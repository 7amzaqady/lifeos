import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Plus, Square, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppLanguage, StudySession, StudySubject, TrackStatus, WeekStartDay } from '../../types/models';
import { getT } from '../../i18n/translations';
import { SUBJECT_COLORS } from '../../data/surahs';
import { getMonthKey, getMonthRange, getWeekEnd, getWeekStart, makeSafeId, pad2 } from '../../lib/dateUtils';
import { round1 } from '../../lib/analytics';
import {
  EmptyState,
  Field,
  Modal,
  Panel,
  SectionTitle,
  StatusToggle3State,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface StudySectionProps {
  subjects: StudySubject[];
  sessions: StudySession[];
  selectedDate: string;
  weekStart: WeekStartDay;
  lang: AppLanguage;
  onCreateSubject: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onCreateSession: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdateSession: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

export function StudySection({
  subjects,
  sessions,
  selectedDate,
  weekStart,
  lang,
  onCreateSubject,
  onDeleteSubject,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
}: StudySectionProps) {
  const t = getT(lang);

  // Accurate tab-inactive-resilient timer using Date.now() deltas
  const [timerRunning, setTimerRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [displayMs, setDisplayMs] = useState(0);
  const [timerSubjectId, setTimerSubjectId] = useState('');
  const [timerTopic, setTimerTopic] = useState('');

  useEffect(() => {
    const tick = () => {
      const total = accumulatedMs + (timerRunning && startedAtMs ? Date.now() - startedAtMs : 0);
      setDisplayMs(total);
    };
    tick();
    if (!timerRunning) return;
    const id = window.setInterval(tick, 1000);
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [timerRunning, startedAtMs, accumulatedMs]);

  const totalSec = Math.floor(displayMs / 1000);
  const formattedTimer = `${pad2(Math.floor(totalSec / 3600))}:${pad2(
    Math.floor((totalSec % 3600) / 60)
  )}:${pad2(totalSec % 60)}`;

  const handleTimerStart = () => {
    setStartedAtMs(Date.now());
    setTimerRunning(true);
  };
  const handleTimerPause = () => {
    if (startedAtMs) setAccumulatedMs((prev) => prev + (Date.now() - startedAtMs));
    setStartedAtMs(null);
    setTimerRunning(false);
  };
  const handleTimerFinish = async () => {
    const finalMs = accumulatedMs + (timerRunning && startedAtMs ? Date.now() - startedAtMs : 0);
    const minutes = Math.max(1, Math.round(finalMs / 60000));
    const sub = subjects.find((s) => s.id === timerSubjectId) || subjects[0];
    if (sub && finalMs >= 5000) {
      await onCreateSession(makeSafeId('study'), {
        dateKey: selectedDate,
        subjectId: sub.id,
        subjectName: sub.name,
        durationMinutes: minutes,
        topic: (timerTopic.trim() || sub.name).slice(0, 200),
        kind: 'session',
        status: 'completed',
        notes: '',
      });
    }
    setTimerRunning(false);
    setStartedAtMs(null);
    setAccumulatedMs(0);
    setDisplayMs(0);
    setTimerTopic('');
  };

  // Modals
  const [subModal, setSubModal] = useState(false);
  const [sesModal, setSesModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'sub' | 'ses'; id: string } | null>(null);

  const [subName, setSubName] = useState('');
  const [subGoal, setSubGoal] = useState('5');
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);

  const [sesDate, setSesDate] = useState(selectedDate);
  const [sesSubId, setSesSubId] = useState('');
  const [sesTopic, setSesTopic] = useState('');
  const [sesDuration, setSesDuration] = useState('45');
  const [sesKind, setSesKind] = useState<'session' | 'assignment'>('session');
  const [sesNotes, setSesNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const wStart = getWeekStart(selectedDate, weekStart);
  const wEnd = getWeekEnd(selectedDate, weekStart);
  const monthRange = useMemo(() => getMonthRange(getMonthKey(selectedDate)), [selectedDate]);

  const stats = useMemo(() => {
    const onlySessions = sessions.filter((s) => s.kind === 'session');
    const weekMin = onlySessions
      .filter((s) => s.dateKey >= wStart && s.dateKey <= wEnd)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const monthMin = onlySessions
      .filter((s) => s.dateKey >= monthRange.start && s.dateKey <= monthRange.end)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const bySubject = subjects.map((sub) => ({
      name: sub.name,
      hours: round1(
        onlySessions
          .filter((s) => s.subjectId === sub.id && s.dateKey >= monthRange.start && s.dateKey <= monthRange.end)
          .reduce((sum, s) => sum + s.durationMinutes, 0) / 60
      ),
    }));
    return {
      weekHours: round1(weekMin / 60),
      monthHours: round1(monthMin / 60),
      bySubject,
    };
  }, [sessions, subjects, wStart, wEnd, monthRange]);

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    setSaving(true);
    try {
      await onCreateSubject(makeSafeId('sub'), {
        name: subName.trim().slice(0, 120),
        weeklyGoalHours: Math.max(0, Math.min(168, Number(subGoal) || 0)),
        color: subColor,
        notes: '',
      });
      setSubName('');
      setSubModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === (sesSubId || subjects[0]?.id));
    if (!sub || !sesTopic.trim()) return;
    setSaving(true);
    try {
      await onCreateSession(makeSafeId('study'), {
        dateKey: sesDate,
        subjectId: sub.id,
        subjectName: sub.name,
        durationMinutes: Math.max(0, Math.min(1440, Number(sesDuration) || 0)),
        topic: sesTopic.trim().slice(0, 200),
        kind: sesKind,
        status: sesKind === 'session' ? 'completed' : 'untracked',
        notes: sesNotes.trim().slice(0, 2000),
      });
      setSesTopic('');
      setSesNotes('');
      setSesModal(false);
    } finally {
      setSaving(false);
    }
  };

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [sessions]
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.study}
        subtitle={
          lang === 'ar'
            ? 'أضف موادك الدراسية وسجّل الجلسات والواجبات واستخدم المؤقّت الدقيق حتى عند تبديل التبويب.'
            : 'Manage subjects, study sessions, assignments, and a tab-resilient live session timer.'
        }
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSubModal(true)} className={buttonSecondaryClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'مادة جديدة' : 'New Subject'}</span>
            </button>
            <button
              type="button"
              disabled={subjects.length === 0}
              onClick={() => {
                setSesDate(selectedDate);
                setSesSubId(subjects[0]?.id || '');
                setSesModal(true);
              }}
              className={buttonPrimaryClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تسجيل جلسة' : 'Log Session'}</span>
            </button>
          </div>
        }
      />

      {/* Timer Card */}
      <Panel className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'مؤقّت الدراسة' : 'Study Session Timer'}
            </h2>
            <p className="font-mono text-4xl font-semibold tabular-nums text-ink" dir="ltr">
              {formattedTimer}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 flex-1 max-w-lg">
            <select
              value={timerSubjectId || subjects[0]?.id || ''}
              onChange={(e) => setTimerSubjectId(e.target.value)}
              disabled={subjects.length === 0}
              className={inputClass}
            >
              {subjects.length === 0 && (
                <option value="">{lang === 'ar' ? 'أضف مادة أولًا' : 'Add a subject first'}</option>
              )}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              value={timerTopic}
              onChange={(e) => setTimerTopic(e.target.value)}
              placeholder={lang === 'ar' ? 'موضوع الجلسة' : 'Session topic'}
              className={inputClass}
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!timerRunning ? (
              <button
                type="button"
                disabled={subjects.length === 0}
                onClick={handleTimerStart}
                className={buttonPrimaryClass}
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>{displayMs > 0 ? (lang === 'ar' ? 'متابعة' : 'Resume') : lang === 'ar' ? 'بدء' : 'Start'}</span>
              </button>
            ) : (
              <button type="button" onClick={handleTimerPause} className={buttonSecondaryClass}>
                <Pause className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={displayMs < 5000 || subjects.length === 0}
              onClick={handleTimerFinish}
              className={buttonSecondaryClass}
            >
              <Square className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'إنهاء وحفظ' : 'Finish'}</span>
            </button>
          </div>
        </div>
      </Panel>

      {/* Stats & Chart */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'ساعات الأسبوع' : 'Weekly Hours'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {stats.weekHours} {t.hoursShort}
          </p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'ساعات الشهر' : 'Monthly Hours'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {stats.monthHours} {t.hoursShort}
          </p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'المواد النشطة' : 'Subjects'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{subjects.length}</p>
        </Panel>
      </div>

      {subjects.length > 0 && (
        <div className="grid lg:grid-cols-3 gap-6">
          <Panel className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'ساعات الدراسة حسب المادة (هذا الشهر)' : 'Study Hours by Subject (This Month)'}
            </h2>
            <div className="h-56 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.bySubject}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="hours" fill="var(--area-study)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel className="space-y-3">
            <h2 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'المواد الدراسية' : 'Subjects'}
            </h2>
            <ul className="divide-y divide-line">
              {subjects.map((sub) => (
                <li key={sub.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{sub.name}</p>
                    <p className="text-xs text-ink-muted font-mono tabular-nums">
                      {lang === 'ar' ? 'الهدف الأسبوعي' : 'Weekly goal'}: {sub.weeklyGoalHours} {t.hoursShort}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'sub', id: sub.id })}
                    aria-label={t.delete}
                    className="p-2 text-ink-muted hover:text-[var(--status-missed)] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {sortedSessions.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد جلسات دراسية بعد' : 'No study sessions yet'}
          description={
            lang === 'ar'
              ? 'أضف مادة دراسية أولًا ثم سجّل جلساتك أو شغّل المؤقّت.'
              : 'Add a subject first, then log study sessions or run the live timer.'
          }
          actionLabel={subjects.length === 0 ? (lang === 'ar' ? 'إضافة مادة' : 'Add Subject') : (lang === 'ar' ? 'تسجيل جلسة' : 'Log Session')}
          onAction={() => (subjects.length === 0 ? setSubModal(true) : setSesModal(true))}
        />
      ) : (
        <Panel className="!p-0 overflow-hidden">
          <ul className="divide-y divide-line">
            {sortedSessions.map((ses) => (
              <li
                key={ses.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-ink">{ses.topic}</p>
                  <p className="text-xs text-ink-muted font-mono tabular-nums">
                    <span className="font-sans">{ses.subjectName}</span> · {ses.dateKey} ·{' '}
                    {ses.durationMinutes} {t.minutesShort} ·{' '}
                    <span className="font-sans">
                      {ses.kind === 'assignment'
                        ? lang === 'ar'
                          ? 'واجب'
                          : 'Assignment'
                        : lang === 'ar'
                        ? 'جلسة'
                        : 'Session'}
                    </span>
                  </p>
                  {ses.notes && <p className="text-xs text-ink-secondary">{ses.notes}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusToggle3State
                    value={ses.status}
                    lang={lang}
                    onChange={(next: TrackStatus) => onUpdateSession(ses.id, { status: next })}
                  />
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'ses', id: ses.id })}
                    aria-label={t.delete}
                    className="p-2 text-ink-muted hover:text-[var(--status-missed)] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {/* Subject Modal */}
      <Modal
        open={subModal}
        title={lang === 'ar' ? 'إضافة مادة دراسية' : 'New Subject'}
        onClose={() => setSubModal(false)}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <Field label={lang === 'ar' ? 'اسم المادة' : 'Subject Name'} htmlFor="sub-name">
            <input
              id="sub-name"
              required
              maxLength={120}
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'هدف الساعات الأسبوعي' : 'Weekly Goal (hours)'} htmlFor="sub-goal">
            <input
              id="sub-goal"
              type="number"
              step="0.5"
              min={0}
              max={168}
              value={subGoal}
              onChange={(e) => setSubGoal(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'اللون' : 'Color'}>
            <div className="flex items-center gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSubColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer border-2 ${
                    subColor === c ? 'border-ink' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSubModal(false)} className={buttonSecondaryClass}>
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className={buttonPrimaryClass}>
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Session Modal */}
      <Modal
        open={sesModal}
        title={lang === 'ar' ? 'تسجيل جلسة أو واجب دراسي' : 'Log Study Entry'}
        onClose={() => setSesModal(false)}
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'المادة' : 'Subject'} htmlFor="ses-sub">
              <select
                id="ses-sub"
                value={sesSubId || subjects[0]?.id || ''}
                onChange={(e) => setSesSubId(e.target.value)}
                className={inputClass}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'النوع' : 'Type'} htmlFor="ses-kind">
              <select
                id="ses-kind"
                value={sesKind}
                onChange={(e) => setSesKind(e.target.value as 'session' | 'assignment')}
                className={inputClass}
              >
                <option value="session">{lang === 'ar' ? 'جلسة دراسة' : 'Study Session'}</option>
                <option value="assignment">{lang === 'ar' ? 'واجب / مهمة' : 'Assignment'}</option>
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'التاريخ' : 'Date'} htmlFor="ses-date">
              <input id="ses-date" type="date" required value={sesDate} onChange={(e) => setSesDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'المدة (دقيقة)' : 'Duration (minutes)'} htmlFor="ses-dur">
              <input
                id="ses-dur"
                type="number"
                min={0}
                max={1440}
                value={sesDuration}
                onChange={(e) => setSesDuration(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'الموضوع' : 'Topic'} htmlFor="ses-topic">
            <input id="ses-topic" required maxLength={200} value={sesTopic} onChange={(e) => setSesTopic(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'ملاحظات' : 'Notes'} htmlFor="ses-notes">
            <textarea id="ses-notes" rows={2} maxLength={2000} value={sesNotes} onChange={(e) => setSesNotes(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSesModal(false)} className={buttonSecondaryClass}>
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className={buttonPrimaryClass}>
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.confirmDeleteTitle}
        description={t.confirmDeleteDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'sub') await onDeleteSubject(deleteTarget.id);
          else await onDeleteSession(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
