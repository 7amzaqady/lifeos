import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { COLLECTION_KEYS, type LifeOSBackupPayload } from './backup';
import type {
  DailyLog,
  FitnessSession,
  Goal,
  Habit,
  HabitEntry,
  JournalEntry,
  LifeOSData,
  MonthlyReview,
  PrayerLog,
  QuranLog,
  Skill,
  SkillSession,
  StudySession,
  StudySubject,
  Task,
  TaskTemplate,
  UserProfile,
  WeeklyReview,
} from '../types/models';
import { DEFAULT_TIMEZONE, makeSafeId } from './dateUtils';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

function clampString(val: string | undefined, max: number): string | undefined {
  if (val === undefined) return undefined;
  return val.slice(0, max);
}

function clampNumber(val: number | undefined, min: number, max: number): number | undefined {
  if (val === undefined || Number.isNaN(val)) return undefined;
  return Math.max(min, Math.min(max, val));
}

export function subscribeOwnerData(
  uid: string,
  onUpdate: (partial: Partial<LifeOSData>) => void,
  onError: (err: Error) => void
): () => void {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // Profile document
  const profilePath = `users/${uid}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          onUpdate({ profile: snap.data() as UserProfile });
        } else {
          onUpdate({ profile: null });
        }
      },
      (err) => handleErr(err, OperationType.GET, profilePath)
    )
  );

  // Helper for bounded subcollection real-time listeners
  const subCol = <T>(
    colName: keyof Omit<LifeOSData, 'profile'>,
    maxDocs: number = 500
  ) => {
    const path = `users/${uid}/${colName}`;
    const q = query(
      collection(db, 'users', uid, colName),
      where('ownerId', '==', uid),
      limit(maxDocs)
    );
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data() as Record<string, unknown>),
            id: d.id,
          })) as T[];
          onUpdate({ [colName]: items } as Partial<LifeOSData>);
        },
        (err) => handleErr(err, OperationType.LIST, path)
      )
    );
  };

  subCol<DailyLog>('dailyLogs', 400);
  subCol<Task>('tasks', 800);
  subCol<TaskTemplate>('taskTemplates', 100);
  subCol<Habit>('habits', 100);
  subCol<HabitEntry>('habitEntries', 1500);
  subCol<PrayerLog>('prayerLogs', 400);
  subCol<QuranLog>('quranLogs', 800);
  subCol<StudySubject>('studySubjects', 100);
  subCol<StudySession>('studySessions', 800);
  subCol<FitnessSession>('fitnessSessions', 600);
  subCol<Skill>('skills', 100);
  subCol<SkillSession>('skillSessions', 800);
  subCol<Goal>('goals', 200);
  subCol<WeeklyReview>('weeklyReviews', 120);
  subCol<MonthlyReview>('monthlyReviews', 60);
  subCol<JournalEntry>('journalEntries', 500);

  return () => {
    for (const u of unsubs) u();
  };
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email?: string | null
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDocs(query(collection(db, 'users', uid, 'dailyLogs'), where('ownerId', '==', uid), limit(1)));
    void snap;
    const payload = stripUndefined({
      ownerId: uid,
      displayName: clampString(displayName || 'Owner', 120) || 'Owner',
      email: email ? clampString(email, 160) : undefined,
      timezone: DEFAULT_TIMEZONE,
      language: 'ar',
      theme: 'light',
      showHijri: true,
      weekStart: 'monday',
      quranDailyTarget: 4,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'email' | 'timezone' | 'language' | 'theme' | 'showHijri' | 'weekStart' | 'quranDailyTarget'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean = stripUndefined({
      displayName: updates.displayName !== undefined ? clampString(updates.displayName, 120) : undefined,
      email: updates.email !== undefined ? clampString(updates.email, 160) : undefined,
      timezone: updates.timezone !== undefined ? clampString(updates.timezone, 64) : undefined,
      language: updates.language,
      theme: updates.theme,
      showHijri: updates.showHijri,
      weekStart: updates.weekStart,
      quranDailyTarget:
        updates.quranDailyTarget !== undefined ? clampNumber(updates.quranDailyTarget, 0, 604) : undefined,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Generic create/update/delete helpers scoped strictly to /users/{uid}/{colName}
export async function createRecord(
  uid: string,
  colName: string,
  id: string,
  data: Record<string, unknown>
): Promise<string> {
  const safeId = id || makeSafeId(colName.slice(0, 4));
  const path = `users/${uid}/${colName}/${safeId}`;
  try {
    const payload = stripUndefined({
      ...data,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', uid, colName, safeId), payload);
    return safeId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRecord(
  uid: string,
  colName: string,
  id: string,
  updates: Record<string, unknown>
): Promise<void> {
  const path = `users/${uid}/${colName}/${id}`;
  try {
    const payload = stripUndefined({
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid, colName, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRecord(uid: string, colName: string, id: string): Promise<void> {
  const path = `users/${uid}/${colName}/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, colName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertDailyLog(
  uid: string,
  dateKey: string,
  exists: boolean,
  data: { focusTaskIds: string[]; focusTitles: string[]; reflectionNote?: string }
): Promise<void> {
  const clean = stripUndefined({
    focusTaskIds: data.focusTaskIds.slice(0, 3),
    focusTitles: data.focusTitles.slice(0, 3).map((s) => s.slice(0, 200)),
    reflectionNote: data.reflectionNote !== undefined ? data.reflectionNote.slice(0, 1000) : undefined,
  });
  if (exists) {
    await updateRecord(uid, 'dailyLogs', dateKey, clean);
  } else {
    await createRecord(uid, 'dailyLogs', dateKey, { dateKey, ...clean });
  }
}

export async function upsertPrayerLog(
  uid: string,
  dateKey: string,
  exists: boolean,
  data: Pick<PrayerLog, 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'notes'>
): Promise<void> {
  const clean = stripUndefined({
    fajr: data.fajr,
    dhuhr: data.dhuhr,
    asr: data.asr,
    maghrib: data.maghrib,
    isha: data.isha,
    notes: data.notes !== undefined ? data.notes.slice(0, 1000) : undefined,
  });
  if (exists) {
    await updateRecord(uid, 'prayerLogs', dateKey, clean);
  } else {
    await createRecord(uid, 'prayerLogs', dateKey, { dateKey, ...clean });
  }
}

export async function upsertHabitEntry(
  uid: string,
  habitId: string,
  dateKey: string,
  exists: boolean,
  status: HabitEntry['status'],
  note?: string
): Promise<void> {
  const entryId = `${habitId}_${dateKey}`;
  const clean = stripUndefined({
    status,
    note: note !== undefined ? note.slice(0, 500) : undefined,
  });
  if (exists) {
    await updateRecord(uid, 'habitEntries', entryId, clean);
  } else {
    await createRecord(uid, 'habitEntries', entryId, { habitId, dateKey, ...clean });
  }
}

export async function upsertWeeklyReview(
  uid: string,
  weekKey: string,
  exists: boolean,
  data: Omit<WeeklyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const clean = stripUndefined({
    weekEnd: data.weekEnd,
    achievements: clampString(data.achievements, 3000),
    lessonsLearned: clampString(data.lessonsLearned, 3000),
    improvements: clampString(data.improvements, 3000),
    biggestChallenge: clampString(data.biggestChallenge, 3000),
    nextWeekPriorities: data.nextWeekPriorities.slice(0, 3).map((s) => s.slice(0, 300)),
    ratings: data.ratings,
  });
  if (exists) {
    await updateRecord(uid, 'weeklyReviews', weekKey, clean);
  } else {
    await createRecord(uid, 'weeklyReviews', weekKey, { weekKey, ...clean });
  }
}

export async function upsertMonthlyReview(
  uid: string,
  monthKey: string,
  exists: boolean,
  data: Omit<MonthlyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const clean = stripUndefined({
    whatChanged: clampString(data.whatChanged, 3000),
    accomplishments: clampString(data.accomplishments, 3000),
    lessonsLearned: clampString(data.lessonsLearned, 3000),
    consistentHabits: clampString(data.consistentHabits, 3000),
    changesForNextMonth: clampString(data.changesForNextMonth, 3000),
    nextMonthGoals: clampString(data.nextMonthGoals, 3000),
  });
  if (exists) {
    await updateRecord(uid, 'monthlyReviews', monthKey, clean);
  } else {
    await createRecord(uid, 'monthlyReviews', monthKey, { monthKey, ...clean });
  }
}

export async function importBackupData(
  uid: string,
  payload: LifeOSBackupPayload
): Promise<number> {
  let count = 0;
  try {
    let batch = writeBatch(db);
    let opsInBatch = 0;

    const commitIfNeeded = async () => {
      if (opsInBatch >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        opsInBatch = 0;
      }
    };

    if (payload.data.profile) {
      const p = payload.data.profile;
      batch.set(
        doc(db, 'users', uid),
        stripUndefined({
          ownerId: uid,
          displayName: clampString(p.displayName || 'Owner', 120),
          email: clampString(p.email, 160),
          timezone: clampString(p.timezone || DEFAULT_TIMEZONE, 64),
          language: p.language === 'en' ? 'en' : 'ar',
          theme: p.theme === 'dark' ? 'dark' : 'light',
          showHijri: Boolean(p.showHijri),
          weekStart:
            p.weekStart === 'saturday' || p.weekStart === 'sunday' ? p.weekStart : 'monday',
          quranDailyTarget: clampNumber(p.quranDailyTarget ?? 4, 0, 604),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      opsInBatch += 1;
      count += 1;
    }

    for (const colKey of COLLECTION_KEYS) {
      const list = payload.data[colKey];
      if (!Array.isArray(list)) continue;
      for (const rawItem of list) {
        const item = rawItem as unknown as Record<string, unknown>;
        const rawId = typeof item.id === 'string' ? item.id : '';
        if (!rawId || rawId.length > 128) continue;
        const { id: _ignoreId, createdAt: _c, updatedAt: _u, ...rest } = item;
        void _ignoreId;
        void _c;
        void _u;
        batch.set(
          doc(db, 'users', uid, colKey, rawId),
          stripUndefined({
            ...rest,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        opsInBatch += 1;
        count += 1;
        await commitIfNeeded();
      }
    }

    if (opsInBatch > 0) {
      await batch.commit();
    }
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function deleteAllOwnerRecords(uid: string): Promise<void> {
  try {
    let batch = writeBatch(db);
    let ops = 0;

    for (const colKey of COLLECTION_KEYS) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, colKey), where('ownerId', '==', uid), limit(1500))
      );
      for (const d of snap.docs) {
        batch.delete(d.ref);
        ops += 1;
        if (ops >= 400) {
          await batch.commit();
          batch = writeBatch(db);
          ops = 0;
        }
      }
    }

    if (ops > 0) {
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
