import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppLanguage,
  AreaRatings,
  LifeOSData,
  MonthlyReview,
  WeekStartDay,
  WeeklyReview,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import {
  addDays,
  diffDays,
  getMonthKey,
  getWeekEnd,
  getWeekStart,
} from '../../lib/dateUtils';
import {
  buildDailySeries,
  calculatePeriodSummary,
  comparePeriods,
  getMonthWeeklyBreakdown,
  getMonthlyComparison,
} from '../../lib/analytics';
import {
  Field,
  Panel,
  SectionTitle,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';

interface AnalyticsReviewsSectionProps {
  data: LifeOSData;
  todayKey: string;
  selectedDate: string;
  weekStart: WeekStartDay;
  lang: AppLanguage;
  onSaveWeeklyReview: (
    weekKey: string,
    payload: Omit<WeeklyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSaveMonthlyReview: (
    monthKey: string,
    payload: Omit<MonthlyReview, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

const DEFAULT_RATINGS: AreaRatings = {
  quran: 3,
  prayer: 3,
  study: 3,
  fitness: 3,
  skills: 3,
  habits: 3,
};

export function AnalyticsReviewsSection({
  data,
  todayKey,
  selectedDate,
  weekStart,
  lang,
  onSaveWeeklyReview,
  onSaveMonthlyReview,
}: AnalyticsReviewsSectionProps) {
  const t = getT(lang);
  const [tab, setTab] = useState<'analytics' | 'weekly' | 'monthly'>('analytics');

  // ---- Analytics Filters & Comparison ----
  const [rangePreset, setRangePreset] = useState<'7' | '30' | '90' | '180' | 'custom'>('30');
  const [customStart, setCustomStart] = useState(addDays(todayKey, -29));
  const [customEnd, setCustomEnd] = useState(todayKey);

  const activeRange = useMemo(() => {
    if (rangePreset === 'custom') {
      const s = customStart <= customEnd ? customStart : customEnd;
      const e = customEnd <= todayKey ? customEnd : todayKey;
      return { start: s, end: e };
    }
    const n = Number(rangePreset);
    return { start: addDays(todayKey, -(n - 1)), end: todayKey };
  }, [rangePreset, customStart, customEnd, todayKey]);

  const previousRange = useMemo(() => {
    const span = Math.max(1, diffDays(activeRange.start, activeRange.end) + 1);
    return {
      start: addDays(activeRange.start, -span),
      end: addDays(activeRange.start, -1),
    };
  }, [activeRange]);

  const summary = useMemo(
    () => calculatePeriodSummary(data, activeRange.start, activeRange.end, todayKey),
    [data, activeRange, todayKey]
  );

  const prevSummary = useMemo(
    () => calculatePeriodSummary(data, previousRange.start, previousRange.end, todayKey),
    [data, previousRange, todayKey]
  );

  const comparison = useMemo(
    () => comparePeriods(summary, prevSummary),
    [summary, prevSummary]
  );

  const dailySeries = useMemo(
    () => buildDailySeries(data, activeRange.start, activeRange.end, todayKey),
    [data, activeRange, todayKey]
  );

  // ---- Weekly Review State (Monday -> Sunday) ----
  const [reviewWeekStart, setReviewWeekStart] = useState(() =>
    getWeekStart(selectedDate, 'monday')
  );
  const reviewWeekEnd = getWeekEnd(reviewWeekStart, 'monday');
  const weekSummary = useMemo(
    () => calculatePeriodSummary(data, reviewWeekStart, reviewWeekEnd, todayKey),
    [data, reviewWeekStart, reviewWeekEnd, todayKey]
  );
  const weekSeries = useMemo(
    () => buildDailySeries(data, reviewWeekStart, reviewWeekEnd, todayKey),
    [data, reviewWeekStart, reviewWeekEnd, todayKey]
  );

  const existingWeekly = useMemo(
    () => data.weeklyReviews.find((w) => w.weekKey === reviewWeekStart),
    [data.weeklyReviews, reviewWeekStart]
  );

  const [wAch, setWAch] = useState('');
  const [wLessons, setWLessons] = useState('');
  const [wImprove, setWImprove] = useState('');
  const [wChallenge, setWChallenge] = useState('');
  const [wP1, setWP1] = useState('');
  const [wP2, setWP2] = useState('');
  const [wP3, setWP3] = useState('');
  const [wRatings, setWRatings] = useState<AreaRatings>(DEFAULT_RATINGS);
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    setWAch(existingWeekly?.achievements || '');
    setWLessons(existingWeekly?.lessonsLearned || '');
    setWImprove(existingWeekly?.improvements || '');
    setWChallenge(existingWeekly?.biggestChallenge || '');
    setWP1(existingWeekly?.nextWeekPriorities?.[0] || '');
    setWP2(existingWeekly?.nextWeekPriorities?.[1] || '');
    setWP3(existingWeekly?.nextWeekPriorities?.[2] || '');
    setWRatings(existingWeekly?.ratings || DEFAULT_RATINGS);
  }, [existingWeekly, reviewWeekStart]);

  const handleSaveWeekly = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReview(true);
    try {
      await onSaveWeeklyReview(reviewWeekStart, {
        weekKey: reviewWeekStart,
        weekEnd: reviewWeekEnd,
        achievements: wAch,
        lessonsLearned: wLessons,
        improvements: wImprove,
        biggestChallenge: wChallenge,
        nextWeekPriorities: [wP1, wP2, wP3].map((s) => s.trim()).filter(Boolean),
        ratings: wRatings,
      });
    } finally {
      setSavingReview(false);
    }
  };

  // ---- Monthly Review State ----
  const [reviewMonth, setReviewMonth] = useState(() => getMonthKey(selectedDate));
  const monthlyComp = useMemo(
    () => getMonthlyComparison(data, reviewMonth, todayKey),
    [data, reviewMonth, todayKey]
  );
  const monthWeeks = useMemo(
    () => getMonthWeeklyBreakdown(data, reviewMonth, todayKey, weekStart),
    [data, reviewMonth, todayKey, weekStart]
  );
  const existingMonthly = useMemo(
    () => data.monthlyReviews.find((m) => m.monthKey === reviewMonth),
    [data.monthlyReviews, reviewMonth]
  );

  const [mChanged, setMChanged] = useState('');
  const [mAcc, setMAcc] = useState('');
  const [mLessons, setMLessons] = useState('');
  const [mHabits, setMHabits] = useState('');
  const [mChangesNext, setMChangesNext] = useState('');
  const [mNextGoals, setMNextGoals] = useState('');

  useEffect(() => {
    setMChanged(existingMonthly?.whatChanged || '');
    setMAcc(existingMonthly?.accomplishments || '');
    setMLessons(existingMonthly?.lessonsLearned || '');
    setMHabits(existingMonthly?.consistentHabits || '');
    setMChangesNext(existingMonthly?.changesForNextMonth || '');
    setMNextGoals(existingMonthly?.nextMonthGoals || '');
  }, [existingMonthly, reviewMonth]);

  const handleSaveMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReview(true);
    try {
      await onSaveMonthlyReview(reviewMonth, {
        monthKey: reviewMonth,
        whatChanged: mChanged,
        accomplishments: mAcc,
        lessonsLearned: mLessons,
        consistentHabits: mHabits,
        changesForNextMonth: mChangesNext,
        nextMonthGoals: mNextGoals,
      });
    } finally {
      setSavingReview(false);
    }
  };

  const metricLabels: Record<string, string> = {
    tasksCompleted: lang === 'ar' ? 'المهام المكتملة' : 'Completed Tasks',
    taskCompletionRate: lang === 'ar' ? 'نسبة إنجاز المهام (%)' : 'Task Completion (%)',
    habitConsistencyRate: lang === 'ar' ? 'التزام العادات (%)' : 'Habit Consistency (%)',
    quranPages: lang === 'ar' ? 'صفحات القرآن' : 'Quran Pages',
    prayerConsistencyRate: lang === 'ar' ? 'التزام الصلاة (%)' : 'Prayer Consistency (%)',
    studyHours: lang === 'ar' ? 'ساعات الدراسة' : 'Study Hours',
    fitnessSessionsCount: lang === 'ar' ? 'جلسات اللياقة' : 'Fitness Sessions',
    skillHours: lang === 'ar' ? 'ساعات المهارات' : 'Skill Hours',
  };

  // Identify strongest & attention areas from actual recorded metrics only
  const areaInsights = useMemo(() => {
    const candidates: Array<{ label: string; score: number | null }> = [
      { label: t.nav.tasks, score: monthlyComp.current.taskCompletionRate },
      { label: t.habits, score: monthlyComp.current.habitConsistencyRate },
      { label: t.prayer, score: monthlyComp.current.prayerConsistencyRate },
    ];
    const valid = candidates.filter(
      (c): c is { label: string; score: number } => c.score !== null
    );
    valid.sort((a, b) => b.score - a.score);
    return {
      strongest: valid[0] || null,
      needsAttention: valid.length > 1 ? valid[valid.length - 1] : null,
    };
  }, [monthlyComp.current, t]);

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.analytics}
        subtitle={
          lang === 'ar'
            ? 'جميع الإحصائيات والمقارنات محسوبة حصريًا من سجلاتك الفعلية في Firestore مع استبعاد التواريخ المستقبلية.'
            : 'All metrics and comparisons are computed strictly from real Firestore records, excluding future dates.'
        }
      />

      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-muted">
        {(['analytics', 'weekly', 'monthly'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === k ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {t.tabs[k]}
          </button>
        ))}
      </div>

      {/* ANALYTICS TAB */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <Panel className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-muted">
              {(
                [
                  { id: '7', ar: 'آخر 7 أيام', en: 'Last 7d' },
                  { id: '30', ar: 'آخر 30 يومًا', en: 'Last 30d' },
                  { id: '90', ar: 'آخر 90 يومًا', en: 'Last 90d' },
                  { id: '180', ar: 'آخر 6 أشهر', en: 'Last 6m' },
                  { id: 'custom', ar: 'مخصّص', en: 'Custom' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setRangePreset(p.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    rangePreset === p.id
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {p[lang]}
                </button>
              ))}
            </div>
            {rangePreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customStart}
                  max={todayKey}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className={`${inputClass} !w-auto`}
                />
                <span className="text-ink-muted">→</span>
                <input
                  type="date"
                  value={customEnd}
                  max={todayKey}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className={`${inputClass} !w-auto`}
                />
              </div>
            )}
            <p className="text-xs font-mono text-ink-muted tabular-nums" dir="ltr">
              {activeRange.start} → {activeRange.end}
            </p>
          </Panel>

          {/* Summary KPI Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.completedTasks}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.tasksCompleted}
                <span className="text-sm font-normal text-ink-muted"> / {summary.tasksTotal}</span>
              </p>
              <p className="text-xs text-ink-secondary font-mono tabular-nums">
                {summary.taskCompletionRate !== null ? `${summary.taskCompletionRate}%` : t.untracked}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'التزام العادات' : 'Habit Consistency'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.habitConsistencyRate !== null ? `${summary.habitConsistencyRate}%` : '—'}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {summary.habitsCompleted} / {summary.habitsTracked} {lang === 'ar' ? 'سجل' : 'tracked'}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'القرآن والصلاة' : 'Quran & Prayer'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.quranPages} {t.pagesShort}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {t.prayer}:{' '}
                {summary.prayerConsistencyRate !== null ? `${summary.prayerConsistencyRate}%` : t.untracked}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'الدراسة والمهارات' : 'Study & Skills'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.studyHours} + {summary.skillHours} {t.hoursShort}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {t.fitness}: {summary.fitnessSessionsCount} ({summary.fitnessMinutes} {t.minutesShort})
              </p>
            </Panel>
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Panel className="space-y-3">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'المهام المكتملة يوميًا' : 'Daily Completed Tasks'}
              </h2>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar dataKey="tasksDone" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="space-y-3">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'صفحات القرآن يوميًا' : 'Daily Quran Pages'}
              </h2>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        borderRadius: 8,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="quranPages"
                      stroke="var(--area-quran)"
                      fill="var(--area-quran)"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="space-y-3">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'دقائق الدراسة والمهارات' : 'Study & Skill Minutes'}
              </h2>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar dataKey="studyMinutes" stackId="a" fill="var(--area-study)" />
                    <Bar dataKey="skillMinutes" stackId="a" fill="var(--area-skills)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="space-y-3">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'دقائق النشاط البدني' : 'Physical Activity Minutes'}
              </h2>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar dataKey="fitnessMinutes" fill="var(--area-fitness)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Period Comparison Table */}
          <Panel className="space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'مقارنة مع الفترة السابقة المماثلة' : 'Comparison vs Previous Period'}
              </h2>
              <span className="font-mono text-xs text-ink-muted tabular-nums" dir="ltr">
                {previousRange.start} → {previousRange.end}
              </span>
            </div>
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="text-start py-2.5 pe-4 font-medium">{lang === 'ar' ? 'المؤشر' : 'Metric'}</th>
                  <th className="text-end py-2.5 px-3 font-medium">{lang === 'ar' ? 'الحالي' : 'Current'}</th>
                  <th className="text-end py-2.5 px-3 font-medium">{lang === 'ar' ? 'السابق' : 'Previous'}</th>
                  <th className="text-end py-2.5 ps-3 font-medium">{lang === 'ar' ? 'الفرق' : 'Change'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono tabular-nums">
                {comparison.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 pe-4 font-sans text-ink">{metricLabels[row.key] || row.key}</td>
                    <td className="py-3 px-3 text-end text-ink">{row.current !== null ? row.current : '—'}</td>
                    <td className="py-3 px-3 text-end text-ink-muted">{row.previous !== null ? row.previous : '—'}</td>
                    <td className="py-3 ps-3 text-end text-ink-secondary">
                      {row.delta !== null
                        ? `${row.delta > 0 ? '+' : ''}${row.delta}${row.deltaPercent !== null ? ` (${row.deltaPercent > 0 ? '+' : ''}${row.deltaPercent}%)` : ''}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}

      {/* WEEKLY REVIEW TAB */}
      {tab === 'weekly' && (
        <div className="space-y-6">
          <Panel className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'الأسبوع (الإثنين → الأحد)' : 'Week (Monday → Sunday)'}
              </h2>
              <p className="font-mono text-xs text-ink-muted tabular-nums" dir="ltr">
                {reviewWeekStart} → {reviewWeekEnd}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReviewWeekStart(addDays(reviewWeekStart, -7))}
                className={buttonSecondaryClass}
              >
                {lang === 'ar' ? 'الأسبوع السابق' : 'Prev Week'}
              </button>
              <button
                type="button"
                onClick={() => setReviewWeekStart(getWeekStart(todayKey, 'monday'))}
                className={buttonSecondaryClass}
              >
                {lang === 'ar' ? 'هذا الأسبوع' : 'This Week'}
              </button>
              <button
                type="button"
                onClick={() => setReviewWeekStart(addDays(reviewWeekStart, 7))}
                className={buttonSecondaryClass}
              >
                {lang === 'ar' ? 'الأسبوع التالي' : 'Next Week'}
              </button>
            </div>
          </Panel>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.completedTasks}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {weekSummary.tasksCompleted} / {weekSummary.tasksTotal}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.quran}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {weekSummary.quranPages} {t.pagesShort}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.study}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {weekSummary.studyHours} {t.hoursShort}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.fitness} / {t.skills}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {weekSummary.fitnessSessionsCount} / {weekSummary.skillHours}{t.hoursShort}
              </p>
            </Panel>
          </div>

          <Panel className="space-y-3">
            <h3 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'تقدّم الأسبوع يومًا بيوم' : 'Daily Week Progress'}
            </h3>
            <div className="h-52 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="tasksDone" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <form onSubmit={handleSaveWeekly} className="space-y-5">
              <h3 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'التأمل الأسبوعي وتقييم المجالات (1–5)' : 'Weekly Reflection & Area Ratings (1–5)'}
              </h3>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(['quran', 'prayer', 'study', 'fitness', 'skills', 'habits'] as const).map((area) => (
                  <Field key={area} label={`${t[area]} (${wRatings[area]}/5)`} htmlFor={`rate-${area}`}>
                    <input
                      id={`rate-${area}`}
                      type="range"
                      min={1}
                      max={5}
                      value={wRatings[area]}
                      onChange={(e) =>
                        setWRatings((prev) => ({ ...prev, [area]: Number(e.target.value) }))
                      }
                      className="w-full accent-[var(--accent-primary)]"
                    />
                  </Field>
                ))}
              </div>

              <Field label={lang === 'ar' ? 'ما أبرز إنجازاتي هذا الأسبوع؟' : 'What were my biggest achievements?'} htmlFor="w-ach">
                <textarea id="w-ach" rows={2} maxLength={3000} value={wAch} onChange={(e) => setWAch(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ماذا تعلّمت؟' : 'What did I learn?'} htmlFor="w-les">
                <textarea id="w-les" rows={2} maxLength={3000} value={wLessons} onChange={(e) => setWLessons(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ما الذي يمكنني تحسينه؟' : 'What could I improve?'} htmlFor="w-imp">
                <textarea id="w-imp" rows={2} maxLength={3000} value={wImprove} onChange={(e) => setWImprove(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ما أكبر تحدٍ واجهته؟' : 'What was my biggest challenge?'} htmlFor="w-cha">
                <textarea id="w-cha" rows={2} maxLength={3000} value={wChallenge} onChange={(e) => setWChallenge(e.target.value)} className={inputClass} />
              </Field>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label={lang === 'ar' ? 'الأولوية 1 للأسبوع القادم' : 'Next Week Priority 1'} htmlFor="wp1">
                  <input id="wp1" maxLength={300} value={wP1} onChange={(e) => setWP1(e.target.value)} className={inputClass} />
                </Field>
                <Field label={lang === 'ar' ? 'الأولوية 2' : 'Priority 2'} htmlFor="wp2">
                  <input id="wp2" maxLength={300} value={wP2} onChange={(e) => setWP2(e.target.value)} className={inputClass} />
                </Field>
                <Field label={lang === 'ar' ? 'الأولوية 3' : 'Priority 3'} htmlFor="wp3">
                  <input id="wp3" maxLength={300} value={wP3} onChange={(e) => setWP3(e.target.value)} className={inputClass} />
                </Field>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={savingReview} className={buttonPrimaryClass}>
                  {t.save}
                </button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* MONTHLY REVIEW TAB */}
      {tab === 'monthly' && (
        <div className="space-y-6">
          <Panel className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'المراجعة الشهرية' : 'Monthly Review'}
              </h2>
              <p className="font-mono text-xs text-ink-muted tabular-nums" dir="ltr">
                {reviewMonth} vs {monthlyComp.prevKey}
              </p>
            </div>
            <input
              type="month"
              value={reviewMonth}
              onChange={(e) => setReviewMonth(e.target.value)}
              className={`${inputClass} !w-auto`}
            />
          </Panel>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.completedTasks}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {monthlyComp.current.tasksCompleted}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{t.quran}</p>
              <p className="font-mono text-xl font-semibold tabular-nums text-ink">
                {monthlyComp.current.quranPages} {t.pagesShort}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'أقوى مجال' : 'Strongest Area'}</p>
              <p className="text-sm font-semibold text-ink">
                {areaInsights.strongest
                  ? `${areaInsights.strongest.label} (${areaInsights.strongest.score}%)`
                  : '—'}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'يحتاج اهتمامًا' : 'Needs Attention'}</p>
              <p className="text-sm font-semibold text-ink">
                {areaInsights.needsAttention
                  ? `${areaInsights.needsAttention.label} (${areaInsights.needsAttention.score}%)`
                  : '—'}
              </p>
            </Panel>
          </div>

          <Panel className="space-y-3 overflow-x-auto">
            <h3 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'مقارنة الأسابيع داخل الشهر' : 'Weekly Breakdown Inside Month'}
            </h3>
            <table className="w-full min-w-[540px] border-collapse text-sm font-mono tabular-nums">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted font-sans">
                  <th className="text-start py-2 pe-3 font-medium">{lang === 'ar' ? 'الأسبوع' : 'Week'}</th>
                  <th className="text-end py-2 px-3 font-medium">{t.nav.tasks}</th>
                  <th className="text-end py-2 px-3 font-medium">{t.quran}</th>
                  <th className="text-end py-2 px-3 font-medium">{t.study}</th>
                  <th className="text-end py-2 ps-3 font-medium">{t.fitness}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {monthWeeks.map((w) => (
                  <tr key={w.start}>
                    <td className="py-2.5 pe-3 text-ink" dir="ltr">
                      {w.start.slice(5)} → {w.end.slice(5)}
                    </td>
                    <td className="py-2.5 px-3 text-end text-ink">{w.tasksCompleted}</td>
                    <td className="py-2.5 px-3 text-end text-ink">{w.quranPages}</td>
                    <td className="py-2.5 px-3 text-end text-ink">{w.studyHours}{t.hoursShort}</td>
                    <td className="py-2.5 ps-3 text-end text-ink">{w.fitnessSessionsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel>
            <form onSubmit={handleSaveMonthly} className="space-y-4">
              <h3 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'التأمل الشهري' : 'Monthly Reflection'}
              </h3>
              <Field label={lang === 'ar' ? 'ما الذي تغيّر هذا الشهر؟' : 'What changed this month?'} htmlFor="m-ch">
                <textarea id="m-ch" rows={2} maxLength={3000} value={mChanged} onChange={(e) => setMChanged(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ما الذي أنجزته؟' : 'What did I accomplish?'} htmlFor="m-ac">
                <textarea id="m-ac" rows={2} maxLength={3000} value={mAcc} onChange={(e) => setMAcc(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ماذا تعلّمت؟' : 'What did I learn?'} htmlFor="m-le">
                <textarea id="m-le" rows={2} maxLength={3000} value={mLessons} onChange={(e) => setMLessons(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'أي عادات أصبحت أكثر ثباتًا؟' : 'Which habits became more consistent?'} htmlFor="m-hb">
                <textarea id="m-hb" rows={2} maxLength={3000} value={mHabits} onChange={(e) => setMHabits(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'ما الذي يجب تغييره الشهر القادم؟' : 'What should I change next month?'} htmlFor="m-nx">
                <textarea id="m-nx" rows={2} maxLength={3000} value={mChangesNext} onChange={(e) => setMChangesNext(e.target.value)} className={inputClass} />
              </Field>
              <Field label={lang === 'ar' ? 'أهدافي الرئيسية للشهر القادم' : 'Main goals for next month'} htmlFor="m-gl">
                <textarea id="m-gl" rows={2} maxLength={3000} value={mNextGoals} onChange={(e) => setMNextGoals(e.target.value)} className={inputClass} />
              </Field>
              <div className="flex justify-end">
                <button type="submit" disabled={savingReview} className={buttonPrimaryClass}>
                  {t.save}
                </button>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}
