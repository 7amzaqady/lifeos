import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Lightbulb,
  MoonStar,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AppLanguage,
  LifeOSData,
  NavSection,
  WeekStartDay,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import { DAILY_REFLECTIONS } from '../../data/surahs';
import {
  addDays,
  formatClock,
  formatGregorianDate,
  formatHijriDate,
  formatShortWeekday,
  formatWeekday,
  getDateRange,
  getWeekEnd,
  getWeekStart,
  getZonedParts,
} from '../../lib/dateUtils';
import {
  calculatePeriodSummary,
  calculatePrayerDaySummary,
  round1,
} from '../../lib/analytics';
import {
  Panel,
  ProgressBar,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';

interface DashboardSectionProps {
  data: LifeOSData;
  lang: AppLanguage;
  timezone: string;
  showHijri: boolean;
  weekStart: WeekStartDay;
  todayKey: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onNavigate: (section: NavSection) => void;
  onSaveFocus: (dateKey: string, focusTaskIds: string[], focusTitles: string[]) => Promise<void>;
  onToggleTaskDone: (taskId: string, done: boolean) => Promise<void>;
}

export function DashboardSection({
  data,
  lang,
  timezone,
  showHijri,
  weekStart,
  todayKey,
  selectedDate,
  onSelectDate,
  onNavigate,
  onSaveFocus,
  onToggleTaskDone,
}: DashboardSectionProps) {
  const t = getT(lang);
  const [now, setNow] = useState(() => new Date());
  const [focusInput, setFocusInput] = useState('');
  const [savingFocus, setSavingFocus] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hour = getZonedParts(now, timezone).hour;
  const greeting =
    hour < 12 ? t.greetingMorning : hour < 17 ? t.greetingAfternoon : t.greetingEvening;
  const firstName = (data.profile?.displayName || '').split(' ')[0] || '';
  const reflectionList = DAILY_REFLECTIONS[lang];
  const daySeed = Number(selectedDate.replace(/-/g, '')) || 1;
  const dailyMessage = reflectionList[daySeed % reflectionList.length];

  const wStart = getWeekStart(selectedDate, weekStart);
  const wEnd = getWeekEnd(selectedDate, weekStart);
  const weekDays = useMemo(() => getDateRange(wStart, wEnd), [wStart, wEnd]);

  const daySummary = useMemo(
    () => calculatePeriodSummary(data, selectedDate, selectedDate, todayKey),
    [data, selectedDate, todayKey]
  );

  const weekSummary = useMemo(
    () => calculatePeriodSummary(data, wStart, wEnd, todayKey),
    [data, wStart, wEnd, todayKey]
  );

  const activeHabits = useMemo(
    () => data.habits.filter((h) => h.active),
    [data.habits]
  );

  const selectedDayTasks = useMemo(
    () => data.tasks.filter((task) => task.dueDate === selectedDate),
    [data.tasks, selectedDate]
  );

  const priorityTasks = useMemo(
    () =>
      selectedDayTasks
        .filter((task) => task.status !== 'completed')
        .sort((a, b) => {
          const order = { high: 0, medium: 1, low: 2 };
          return order[a.priority] - order[b.priority];
        })
        .slice(0, 5),
    [selectedDayTasks]
  );

  const upcomingTasks = useMemo(
    () =>
      data.tasks
        .filter((task) => task.dueDate > selectedDate && task.status !== 'completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [data.tasks, selectedDate]
  );

  const recentlyCompleted = useMemo(
    () =>
      data.tasks
        .filter((task) => task.status === 'completed')
        .sort((a, b) => (b.completedAt || b.dueDate).localeCompare(a.completedAt || a.dueDate))
        .slice(0, 5),
    [data.tasks]
  );

  const dailyLog = useMemo(
    () => data.dailyLogs.find((d) => d.dateKey === selectedDate),
    [data.dailyLogs, selectedDate]
  );
  const focusTitles = dailyLog?.focusTitles || [];
  const focusTaskIds = dailyLog?.focusTaskIds || [];

  const quranToday = round1(
    data.quranLogs
      .filter((q) => q.dateKey === selectedDate)
      .reduce((s, q) => s + q.pages, 0)
  );
  const quranTarget = data.profile?.quranDailyTarget || 4;
  const prayerLog = data.prayerLogs.find((p) => p.dateKey === selectedDate);
  const prayerDay = calculatePrayerDaySummary(prayerLog);
  const studyTodayMin = Math.round(
    data.studySessions
      .filter((s) => s.dateKey === selectedDate && s.kind === 'session')
      .reduce((s, x) => s + x.durationMinutes, 0)
  );
  const fitnessTodayMin = Math.round(
    data.fitnessSessions
      .filter((f) => f.dateKey === selectedDate)
      .reduce((s, x) => s + x.durationMinutes, 0)
  );
  const skillsTodayMin = Math.round(
    data.skillSessions
      .filter((sk) => sk.dateKey === selectedDate)
      .reduce((s, x) => s + x.durationMinutes, 0)
  );

  const handleAddFocus = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = focusInput.trim();
    if (!trimmed || focusTitles.length >= 3) return;
    setSavingFocus(true);
    try {
      await onSaveFocus(selectedDate, focusTaskIds, [...focusTitles, trimmed]);
      setFocusInput('');
    } finally {
      setSavingFocus(false);
    }
  };

  const handleRemoveFocus = async (idx: number) => {
    const next = focusTitles.filter((_, i) => i !== idx);
    await onSaveFocus(selectedDate, focusTaskIds, next);
  };

  const JumpArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  const areas = [
    {
      id: 'quran_prayer' as NavSection,
      label: t.quran,
      color: 'var(--area-quran)',
      icon: BookOpen,
      metric: `${quranToday} / ${quranTarget} ${t.pagesShort}`,
      progress: quranTarget > 0 ? Math.min(100, (quranToday / quranTarget) * 100) : 0,
    },
    {
      id: 'quran_prayer' as NavSection,
      label: t.prayer,
      color: 'var(--area-prayer)',
      icon: MoonStar,
      metric:
        prayerDay.tracked > 0
          ? `${prayerDay.completed} / 5 (${prayerDay.rate ?? 0}%)`
          : t.untracked,
      progress: (prayerDay.completed / 5) * 100,
    },
    {
      id: 'study' as NavSection,
      label: t.study,
      color: 'var(--area-study)',
      icon: GraduationCap,
      metric: `${studyTodayMin} ${t.minutesShort}`,
      progress: Math.min(100, (studyTodayMin / 120) * 100),
    },
    {
      id: 'fitness' as NavSection,
      label: t.fitness,
      color: 'var(--area-fitness)',
      icon: Activity,
      metric: `${fitnessTodayMin} ${t.minutesShort}`,
      progress: Math.min(100, (fitnessTodayMin / 45) * 100),
    },
    {
      id: 'skills' as NavSection,
      label: t.skills,
      color: 'var(--area-skills)',
      icon: Lightbulb,
      metric: `${skillsTodayMin} ${t.minutesShort}`,
      progress: Math.min(100, (skillsTodayMin / 60) * 100),
    },
  ];

  const dayProgress = daySummary.taskCompletionRate ?? 0;
  const weekProgress = weekSummary.taskCompletionRate ?? 0;

  return (
    <div className="space-y-8">
      {/* Header Greeting & Clock */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-line">
        <div className="space-y-2 min-w-0">
          <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{formatWeekday(selectedDate, lang)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatGregorianDate(selectedDate, lang)}</span>
            {showHijri && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatHijriDate(selectedDate, lang)}</span>
              </>
            )}
          </p>
          <h1 className="text-3xl font-semibold text-ink tracking-tight">
            {greeting}
            {firstName ? `، ${firstName}` : ''}
          </h1>
          <p className="text-sm text-ink-secondary max-w-xl leading-relaxed">{dailyMessage}</p>
        </div>

        <div className="flex flex-col md:items-end gap-2 shrink-0">
          <div
            dir="ltr"
            className="font-mono text-3xl sm:text-4xl font-medium tabular-nums text-ink tracking-tight"
          >
            {formatClock(now, timezone)}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span dir="ltr">{timezone}</span>
            {selectedDate !== todayKey && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onSelectDate(todayKey)}
                  className="text-accent hover:underline cursor-pointer font-medium"
                >
                  {lang === 'ar' ? 'العودة إلى اليوم' : 'Back to Today'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Compact Weekly Calendar Navigation */}
      <Panel className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Calendar className="w-4 h-4 text-ink-muted" aria-hidden="true" />
            <span>
              {lang === 'ar' ? 'التقويم الأسبوعي' : 'Weekly Calendar'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, -7))}
              aria-label="Previous week"
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <PrevIcon className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-line text-ink hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.today}
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, 7))}
              aria-label="Next week"
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <NextIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((dk) => {
            const isSelected = dk === selectedDate;
            const isToday = dk === todayKey;
            const dayNum = dk.slice(8);
            const hasActivity =
              data.tasks.some((x) => x.dueDate === dk) ||
              data.habitEntries.some((x) => x.dateKey === dk) ||
              data.prayerLogs.some((x) => x.dateKey === dk) ||
              data.quranLogs.some((x) => x.dateKey === dk);
            return (
              <button
                key={dk}
                type="button"
                onClick={() => onSelectDate(dk)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl border transition-colors cursor-pointer min-h-[64px] ${
                  isSelected
                    ? 'bg-accent text-accent-ink border-accent'
                    : isToday
                    ? 'bg-accent-soft text-accent border-accent/40'
                    : 'bg-canvas border-line text-ink hover:bg-surface-muted'
                }`}
              >
                <span className={`text-[11px] truncate max-w-full ${isSelected ? 'text-accent-ink/85' : 'text-ink-muted'}`}>
                  {formatShortWeekday(dk, lang)}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums">{dayNum}</span>
                <span
                  className={`text-[10px] leading-none h-2 ${
                    hasActivity
                      ? isSelected
                        ? 'text-accent-ink'
                        : 'text-accent'
                      : 'opacity-0'
                  }`}
                >
                  •
                </span>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Daily Overview KPIs */}
      <section aria-labelledby="daily-overview-heading" className="space-y-4">
        <h2 id="daily-overview-heading" className="text-lg font-semibold text-ink">
          {t.dailyOverview}
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <Panel className="space-y-2">
            <p className="text-xs text-ink-muted">{t.completedTasks}</p>
            <p className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {daySummary.tasksCompleted}
              <span className="text-base text-ink-muted font-normal">
                {' '}
                / {daySummary.tasksTotal}
              </span>
            </p>
          </Panel>

          <Panel className="space-y-2">
            <p className="text-xs text-ink-muted">{t.completionRate}</p>
            <p className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {daySummary.taskCompletionRate !== null ? `${daySummary.taskCompletionRate}%` : '—'}
            </p>
          </Panel>

          <Panel className="space-y-2">
            <p className="text-xs text-ink-muted">{t.activeHabits}</p>
            <p className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeHabits.length}
            </p>
          </Panel>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Panel className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-ink">{t.todayProgress}</span>
              <span className="font-mono text-ink-secondary tabular-nums">
                {daySummary.taskCompletionRate !== null ? `${dayProgress}%` : t.untracked}
              </span>
            </div>
            <ProgressBar value={dayProgress} />
          </Panel>

          <Panel className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-ink">{t.weeklyProgress}</span>
              <span className="font-mono text-ink-secondary tabular-nums">
                {weekSummary.taskCompletionRate !== null ? `${weekProgress}%` : t.untracked}
              </span>
            </div>
            <ProgressBar value={weekProgress} color="var(--area-prayer)" />
          </Panel>
        </div>
      </section>

      {/* Today's Focus */}
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">{t.todaysFocus}</h2>
            <p className="text-xs text-ink-muted">{t.focusHint}</p>
          </div>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {focusTitles.length} / 3
          </span>
        </div>

        {focusTitles.length > 0 ? (
          <div className="grid sm:grid-cols-3 gap-3">
            {focusTitles.map((item, idx) => (
              <div
                key={`${item}_${idx}`}
                className="flex items-start justify-between gap-3 p-4 rounded-xl bg-accent-soft border border-accent/25"
              >
                <div className="space-y-1 min-w-0">
                  <span className="font-mono text-xs text-accent tabular-nums">0{idx + 1}.</span>
                  <p className="text-sm font-medium text-ink leading-snug break-words">{item}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFocus(idx)}
                  aria-label={`Remove priority ${item}`}
                  className="p-1 text-ink-muted hover:text-[var(--status-missed)] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-muted py-2">
            {lang === 'ar'
              ? 'لم تحدّد أولويات لهذا اليوم بعد.'
              : 'No priorities set for this day yet.'}
          </p>
        )}

        {focusTitles.length < 3 && (
          <form onSubmit={handleAddFocus} className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              value={focusInput}
              onChange={(e) => setFocusInput(e.target.value)}
              maxLength={180}
              placeholder={t.addFocusPlaceholder}
              className={inputClass}
            />
            <button
              type="submit"
              disabled={savingFocus || !focusInput.trim()}
              className={buttonPrimaryClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.add}</span>
            </button>
          </form>
        )}
      </Panel>

      {/* Life Areas Overview */}
      <section aria-labelledby="life-areas-heading" className="space-y-4">
        <h2 id="life-areas-heading" className="text-lg font-semibold text-ink">
          {t.lifeAreas}
        </h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {areas.map((area) => {
            const Icon = area.icon;
            return (
              <Panel key={area.label} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{area.label}</span>
                    <Icon className="w-4 h-4 shrink-0" style={{ color: area.color }} aria-hidden="true" />
                  </div>
                  <p className="font-mono text-sm font-medium text-ink-secondary tabular-nums">
                    {area.metric}
                  </p>
                  <ProgressBar value={area.progress} color={area.color} height="h-1.5" />
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(area.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer pt-1"
                >
                  <span>{t.openSection}</span>
                  <JumpArrow className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </Panel>
            );
          })}
        </div>
      </section>

      {/* Task Queues */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Panel className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-ink">{t.priorityTasks}</h3>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              {t.all}
            </button>
          </div>
          {priorityTasks.length === 0 ? (
            <p className="text-sm text-ink-muted">{t.noDataYet}</p>
          ) : (
            <ul className="divide-y divide-line">
              {priorityTasks.map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTaskDone(task.id, true)}
                    className="text-start flex-1 min-w-0 cursor-pointer group"
                  >
                    <p className="text-sm font-medium text-ink group-hover:text-accent transition-colors truncate">
                      {task.title}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {task.category} · {t[task.priority]}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="space-y-4">
          <h3 className="text-base font-semibold text-ink">{t.upcomingTasks}</h3>
          {upcomingTasks.length === 0 ? (
            <p className="text-sm text-ink-muted">{t.noDataYet}</p>
          ) : (
            <ul className="divide-y divide-line">
              {upcomingTasks.map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-ink truncate">{task.title}</span>
                  <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                    {task.dueDate.slice(5)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="space-y-4">
          <h3 className="text-base font-semibold text-ink">{t.recentlyCompleted}</h3>
          {recentlyCompleted.length === 0 ? (
            <p className="text-sm text-ink-muted">{t.noDataYet}</p>
          ) : (
            <ul className="divide-y divide-line">
              {recentlyCompleted.map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-ink-secondary line-through truncate">
                    {task.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleTaskDone(task.id, false)}
                    className={`${buttonSecondaryClass} !py-1 !px-2.5 !text-xs`}
                  >
                    {lang === 'ar' ? 'إعادة فتح' : 'Reopen'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
