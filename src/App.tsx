import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from './lib/firebase';
import { isAuthorizedOwner, isOwnerConfigured } from './config/owner';
import {
  createRecord,
  deleteAllOwnerRecords,
  deleteRecord,
  ensureUserProfile,
  importBackupData,
  subscribeOwnerData,
  updateRecord,
  updateUserProfile,
  upsertDailyLog,
  upsertHabitEntry,
  upsertMonthlyReview,
  upsertPrayerLog,
  upsertWeeklyReview,
} from './lib/firestoreService';
import {
  DEFAULT_TIMEZONE,
  addDays,
  getDateRange,
  getTodayKey,
  makeSafeId,
  msUntilNextLocalMidnight,
} from './lib/dateUtils';
import { buildMissingRecurringTaskDates } from './lib/analytics';
import type {
  AppLanguage,
  LifeOSData,
  MonthlyReview,
  NavSection,
  PrayerLog,
  ThemeMode,
  TrackStatus,
  WeekStartDay,
  WeeklyReview,
} from './types/models';
import { getT } from './i18n/translations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { AppShell } from './components/AppShell';
import { ToastBanner, type ToastState } from './components/Toast';
import { DashboardSection } from './components/sections/DashboardSection';
import { TasksSection } from './components/sections/TasksSection';
import { HabitsSection } from './components/sections/HabitsSection';
import { QuranPrayerSection } from './components/sections/QuranPrayerSection';
import { StudySection } from './components/sections/StudySection';
import { FitnessSection } from './components/sections/FitnessSection';
import { SkillsSection } from './components/sections/SkillsSection';
import { GoalsSection } from './components/sections/GoalsSection';
import { AnalyticsReviewsSection } from './components/sections/AnalyticsReviewsSection';
import { JournalSection } from './components/sections/JournalSection';
import { SettingsSection } from './components/sections/SettingsSection';

const EMPTY_DATA: LifeOSData = {
  profile: null,
  dailyLogs: [],
  tasks: [],
  taskTemplates: [],
  habits: [],
  habitEntries: [],
  prayerLogs: [],
  quranLogs: [],
  studySubjects: [],
  studySessions: [],
  fitnessSessions: [],
  skills: [],
  skillSessions: [],
  goals: [],
  weeklyReviews: [],
  monthlyReviews: [],
  journalEntries: [],
};

function readPref<T extends string>(key: string, fallback: T): T {
  try {
    const val = window.localStorage.getItem(key);
    return (val as T) || fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [data, setData] = useState<LifeOSData>(EMPTY_DATA);
  const [dataLoading, setDataLoading] = useState(false);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [toast, setToast] = useState<ToastState | null>(null);

  // UI preferences cached locally for instant paint before Firestore profile loads
  const [theme, setTheme] = useState<ThemeMode>(() =>
    readPref<ThemeMode>('mylifeos_theme', 'light')
  );
  const [lang, setLang] = useState<AppLanguage>(() =>
    readPref<AppLanguage>('mylifeos_lang', 'ar')
  );
  const timezone = data.profile?.timezone || DEFAULT_TIMEZONE;
  const showHijri = data.profile?.showHijri ?? true;
  const weekStart: WeekStartDay = data.profile?.weekStart || 'monday';

  const [todayKey, setTodayKey] = useState(() => getTodayKey(DEFAULT_TIMEZONE));
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey(DEFAULT_TIMEZONE));

  const t = getT(lang);

  const notify = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), kind, message });
  }, []);

  // Sync HTML dir/lang/dark class
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem('mylifeos_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('mylifeos_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Automatic local midnight date rollover
  useEffect(() => {
    const syncDay = () => {
      const next = getTodayKey(timezone);
      setTodayKey((prev) => {
        if (prev !== next) {
          setSelectedDate((sel) => (sel === prev ? next : sel));
        }
        return next;
      });
    };
    syncDay();
    const timer = window.setTimeout(syncDay, msUntilNextLocalMidnight(new Date(), timezone));
    return () => window.clearTimeout(timer);
  }, [timezone, todayKey]);

  // Test Firestore connection & subscribe auth
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Strict single-owner gate: ONLY subscribe to Firestore when OWNER_UID is configured & matches!
  const configured = isOwnerConfigured();
  const isOwner = Boolean(user && configured && isAuthorizedOwner(user.uid) && user.emailVerified);

  useEffect(() => {
    if (!authReady || !isOwner || !user) {
      setData(EMPTY_DATA);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let profileEnsured = false;

    const unsubscribe = subscribeOwnerData(
      user.uid,
      (partial) => {
        setData((prev) => {
          const next = { ...prev, ...partial };
          return next;
        });
        if (partial.profile) {
          if (partial.profile.theme === 'dark' || partial.profile.theme === 'light') {
            setTheme(partial.profile.theme);
          }
          if (partial.profile.language === 'ar' || partial.profile.language === 'en') {
            setLang(partial.profile.language);
          }
        } else if (partial.profile === null && !profileEnsured) {
          profileEnsured = true;
          ensureUserProfile(user.uid, user.displayName || 'Owner', user.email).catch((err) => {
            console.error('Failed to initialize profile:', err);
          });
        }
        setDataLoading(false);
      },
      (err) => {
        setDataLoading(false);
        notify('error', err.message);
      }
    );

    return unsubscribe;
  }, [authReady, isOwner, user, notify]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSection('dashboard');
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (isOwner && user && data.profile) {
      updateUserProfile(user.uid, { theme: next }).catch(() => {});
    }
  };

  const handleToggleLang = () => {
    const next: AppLanguage = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    if (isOwner && user && data.profile) {
      updateUserProfile(user.uid, { language: next }).catch(() => {});
    }
  };

  const runAction = async (fn: () => Promise<void>, successMsg?: string) => {
    try {
      await fn();
      if (successMsg) notify('success', successMsg);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : t.errorGeneric);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
        <p className="text-sm text-ink-secondary">{t.loading}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <ErrorBoundary>
        <AuthGate
          mode="signed_out"
          user={null}
          lang={lang}
          theme={theme}
          signingIn={signingIn}
          authError={authError}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onToggleTheme={handleToggleTheme}
          onToggleLang={handleToggleLang}
        />
      </ErrorBoundary>
    );
  }

  if (!configured) {
    return (
      <ErrorBoundary>
        <AuthGate
          mode="setup_required"
          user={user}
          lang={lang}
          theme={theme}
          signingIn={false}
          authError={null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onToggleTheme={handleToggleTheme}
          onToggleLang={handleToggleLang}
        />
      </ErrorBoundary>
    );
  }

  if (!isAuthorizedOwner(user.uid)) {
    return (
      <ErrorBoundary>
        <AuthGate
          mode="access_denied"
          user={user}
          lang={lang}
          theme={theme}
          signingIn={false}
          authError={null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onToggleTheme={handleToggleTheme}
          onToggleLang={handleToggleLang}
        />
      </ErrorBoundary>
    );
  }

  if (!user.emailVerified) {
    return (
      <ErrorBoundary>
        <AuthGate
          mode="email_unverified"
          user={user}
          lang={lang}
          theme={theme}
          signingIn={false}
          authError={null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onToggleTheme={handleToggleTheme}
          onToggleLang={handleToggleLang}
        />
      </ErrorBoundary>
    );
  }

  const uid = user.uid;

  return (
    <ErrorBoundary>
      <AppShell
        activeSection={section}
        onSelectSection={setSection}
        lang={lang}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        userName={data.profile?.displayName || user.displayName || user.email || 'Owner'}
      >
        {dataLoading ? (
          <div className="py-16 text-center text-sm text-ink-secondary">{t.loading}</div>
        ) : (
          <>
            {section === 'dashboard' && (
              <DashboardSection
                data={data}
                lang={lang}
                timezone={timezone}
                showHijri={showHijri}
                weekStart={weekStart}
                todayKey={todayKey}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onNavigate={setSection}
                onSaveFocus={async (dk, focusTaskIds, focusTitles) => {
                  const exists = data.dailyLogs.some((d) => d.dateKey === dk);
                  await runAction(
                    () => upsertDailyLog(uid, dk, exists, { focusTaskIds, focusTitles }),
                    t.savedSuccess
                  );
                }}
                onToggleTaskDone={async (taskId, done) => {
                  await runAction(() =>
                    updateRecord(uid, 'tasks', taskId, {
                      status: done ? 'completed' : 'untracked',
                      completedAt: done ? new Date().toISOString() : '',
                    })
                  );
                }}
              />
            )}

            {section === 'tasks' && (
              <TasksSection
                tasks={data.tasks}
                templates={data.taskTemplates}
                selectedDate={selectedDate}
                lang={lang}
                onCreateTask={(id, payload) =>
                  runAction(() => createRecord(uid, 'tasks', id, payload).then(() => {}), t.savedSuccess)
                }
                onUpdateTask={(id, updates) =>
                  runAction(() => updateRecord(uid, 'tasks', id, updates))
                }
                onDeleteTask={(id) =>
                  runAction(() => deleteRecord(uid, 'tasks', id), t.deletedSuccess)
                }
                onCreateTemplate={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'taskTemplates', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onDeleteTemplate={(id) =>
                  runAction(() => deleteRecord(uid, 'taskTemplates', id), t.deletedSuccess)
                }
                onSyncRecurring={async () => {
                  const next7 = getDateRange(todayKey, addDays(todayKey, 6));
                  const origins = data.tasks.filter(
                    (tk) => tk.recurrence !== 'none' && (!tk.recurrenceGroupId || tk.recurrenceGroupId === tk.id)
                  );
                  let created = 0;
                  for (const orig of origins) {
                    const missingDates = buildMissingRecurringTaskDates(orig, data.tasks, next7);
                    for (const dk of missingDates) {
                      await createRecord(uid, 'tasks', makeSafeId('task'), {
                        title: orig.title,
                        description: orig.description || '',
                        category: orig.category,
                        dueDate: dk,
                        priority: orig.priority,
                        status: 'untracked',
                        estimatedMinutes: orig.estimatedMinutes,
                        notes: orig.notes || '',
                        recurrence: orig.recurrence,
                        recurrenceGroupId: orig.recurrenceGroupId || orig.id,
                      });
                      created += 1;
                    }
                  }
                  notify(
                    'success',
                    lang === 'ar'
                      ? `تم توليد ${created} مهمة متكررة للأيام القادمة.`
                      : `Generated ${created} recurring task occurrences.`
                  );
                  return created;
                }}
              />
            )}

            {section === 'habits' && (
              <HabitsSection
                habits={data.habits}
                entries={data.habitEntries}
                todayKey={todayKey}
                selectedDate={selectedDate}
                weekStart={weekStart}
                lang={lang}
                onCreateHabit={(id, payload) =>
                  runAction(() => createRecord(uid, 'habits', id, payload).then(() => {}), t.savedSuccess)
                }
                onUpdateHabit={(id, updates) =>
                  runAction(() => updateRecord(uid, 'habits', id, updates), t.savedSuccess)
                }
                onDeleteHabit={(id) =>
                  runAction(() => deleteRecord(uid, 'habits', id), t.deletedSuccess)
                }
                onSetHabitStatus={async (habitId, dk, status: TrackStatus) => {
                  const exists = data.habitEntries.some(
                    (e) => e.habitId === habitId && e.dateKey === dk
                  );
                  await runAction(() => upsertHabitEntry(uid, habitId, dk, exists, status));
                }}
              />
            )}

            {section === 'quran_prayer' && (
              <QuranPrayerSection
                quranLogs={data.quranLogs}
                prayerLogs={data.prayerLogs}
                dailyTarget={data.profile?.quranDailyTarget ?? 4}
                selectedDate={selectedDate}
                todayKey={todayKey}
                weekStart={weekStart}
                lang={lang}
                onUpdateTarget={(pages) =>
                  runAction(() => updateUserProfile(uid, { quranDailyTarget: pages }), t.savedSuccess)
                }
                onCreateQuran={(id, payload) =>
                  runAction(() => createRecord(uid, 'quranLogs', id, payload).then(() => {}), t.savedSuccess)
                }
                onDeleteQuran={(id) =>
                  runAction(() => deleteRecord(uid, 'quranLogs', id), t.deletedSuccess)
                }
                onUpsertPrayer={async (
                  dk,
                  payload: Pick<PrayerLog, 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'notes'>
                ) => {
                  const exists = data.prayerLogs.some((p) => p.dateKey === dk);
                  await runAction(() => upsertPrayerLog(uid, dk, exists, payload));
                }}
              />
            )}

            {section === 'study' && (
              <StudySection
                subjects={data.studySubjects}
                sessions={data.studySessions}
                selectedDate={selectedDate}
                weekStart={weekStart}
                lang={lang}
                onCreateSubject={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'studySubjects', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onDeleteSubject={(id) =>
                  runAction(() => deleteRecord(uid, 'studySubjects', id), t.deletedSuccess)
                }
                onCreateSession={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'studySessions', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onUpdateSession={(id, updates) =>
                  runAction(() => updateRecord(uid, 'studySessions', id, updates))
                }
                onDeleteSession={(id) =>
                  runAction(() => deleteRecord(uid, 'studySessions', id), t.deletedSuccess)
                }
              />
            )}

            {section === 'fitness' && (
              <FitnessSection
                sessions={data.fitnessSessions}
                selectedDate={selectedDate}
                weekStart={weekStart}
                lang={lang}
                onCreate={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'fitnessSessions', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onDelete={(id) =>
                  runAction(() => deleteRecord(uid, 'fitnessSessions', id), t.deletedSuccess)
                }
              />
            )}

            {section === 'skills' && (
              <SkillsSection
                skills={data.skills}
                sessions={data.skillSessions}
                selectedDate={selectedDate}
                lang={lang}
                onCreateSkill={(id, payload) =>
                  runAction(() => createRecord(uid, 'skills', id, payload).then(() => {}), t.savedSuccess)
                }
                onUpdateSkill={(id, updates) =>
                  runAction(() => updateRecord(uid, 'skills', id, updates), t.savedSuccess)
                }
                onDeleteSkill={(id) =>
                  runAction(() => deleteRecord(uid, 'skills', id), t.deletedSuccess)
                }
                onCreateSession={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'skillSessions', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onDeleteSession={(id) =>
                  runAction(() => deleteRecord(uid, 'skillSessions', id), t.deletedSuccess)
                }
              />
            )}

            {section === 'goals' && (
              <GoalsSection
                data={data}
                selectedDate={selectedDate}
                todayKey={todayKey}
                lang={lang}
                onCreate={(id, payload) =>
                  runAction(() => createRecord(uid, 'goals', id, payload).then(() => {}), t.savedSuccess)
                }
                onUpdate={(id, updates) =>
                  runAction(() => updateRecord(uid, 'goals', id, updates))
                }
                onDelete={(id) =>
                  runAction(() => deleteRecord(uid, 'goals', id), t.deletedSuccess)
                }
              />
            )}

            {section === 'analytics' && (
              <AnalyticsReviewsSection
                data={data}
                todayKey={todayKey}
                selectedDate={selectedDate}
                weekStart={weekStart}
                lang={lang}
                onSaveWeeklyReview={async (
                  weekKey,
                  payload: Omit<WeeklyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
                ) => {
                  const exists = data.weeklyReviews.some((w) => w.weekKey === weekKey);
                  await runAction(
                    () => upsertWeeklyReview(uid, weekKey, exists, payload),
                    t.savedSuccess
                  );
                }}
                onSaveMonthlyReview={async (
                  monthKey,
                  payload: Omit<MonthlyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
                ) => {
                  const exists = data.monthlyReviews.some((m) => m.monthKey === monthKey);
                  await runAction(
                    () => upsertMonthlyReview(uid, monthKey, exists, payload),
                    t.savedSuccess
                  );
                }}
              />
            )}

            {section === 'journal' && (
              <JournalSection
                entries={data.journalEntries}
                selectedDate={selectedDate}
                lang={lang}
                onCreate={(id, payload) =>
                  runAction(
                    () => createRecord(uid, 'journalEntries', id, payload).then(() => {}),
                    t.savedSuccess
                  )
                }
                onUpdate={(id, updates) =>
                  runAction(() => updateRecord(uid, 'journalEntries', id, updates), t.savedSuccess)
                }
                onDelete={(id) =>
                  runAction(() => deleteRecord(uid, 'journalEntries', id), t.deletedSuccess)
                }
              />
            )}

            {section === 'settings' && (
              <SettingsSection
                user={user}
                data={data}
                lang={lang}
                theme={theme}
                timezone={timezone}
                showHijri={showHijri}
                weekStart={weekStart}
                onUpdatePrefs={async (updates) => {
                  if (updates.theme) setTheme(updates.theme);
                  if (updates.language) setLang(updates.language);
                  await runAction(() => updateUserProfile(uid, updates), t.savedSuccess);
                }}
                onImportBackup={async (payload) => {
                  const count = await importBackupData(uid, payload);
                  return count;
                }}
                onDeleteAll={async () => {
                  await runAction(() => deleteAllOwnerRecords(uid), t.deletedSuccess);
                }}
                onSignOut={handleSignOut}
                onNotify={notify}
              />
            )}
          </>
        )}
      </AppShell>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </ErrorBoundary>
  );
}
