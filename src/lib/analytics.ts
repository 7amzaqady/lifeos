import type {
  FitnessSession,
  Goal,
  Habit,
  HabitEntry,
  LifeOSData,
  PrayerKey,
  PrayerLog,
  QuranLog,
  SkillSession,
  StudySession,
  Task,
} from '../types/models';
import {
  addDays,
  excludeFutureDates,
  getDateRange,
  getMonthRange,
  getPreviousMonthKey,
  getWeekEnd,
  getWeekStart,
} from './dateUtils';

export const PRAYER_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface PeriodSummary {
  start: string;
  end: string;
  daysCount: number;
  tasksCompleted: number;
  tasksTracked: number;
  tasksTotal: number;
  taskCompletionRate: number | null;
  habitsCompleted: number;
  habitsTracked: number;
  habitConsistencyRate: number | null;
  quranPages: number;
  quranMinutes: number;
  quranDaysLogged: number;
  prayersCompleted: number;
  prayersTracked: number;
  prayerConsistencyRate: number | null;
  studyMinutes: number;
  studyHours: number;
  studySessionsCount: number;
  fitnessSessionsCount: number;
  fitnessMinutes: number;
  skillMinutes: number;
  skillHours: number;
  skillSessionsCount: number;
  goalsAverageProgress: number | null;
}

export interface PeriodComparisonMetric {
  key: string;
  current: number | null;
  previous: number | null;
  delta: number | null;
  deltaPercent: number | null;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function calculateHabitStreaks(
  habitId: string,
  entries: HabitEntry[],
  todayKey: string
): { current: number; best: number; completedCount: number; trackedCount: number } {
  const byDate = new Map<string, HabitEntry['status']>();
  let completedCount = 0;
  let trackedCount = 0;

  for (const e of entries) {
    if (e.habitId !== habitId) continue;
    if (e.dateKey > todayKey) continue;
    byDate.set(e.dateKey, e.status);
    if (e.status === 'completed') {
      completedCount += 1;
      trackedCount += 1;
    } else if (e.status === 'not_completed') {
      trackedCount += 1;
    }
  }

  // Current streak walking backward from today (if today untracked, start at yesterday)
  let current = 0;
  let cursor = byDate.get(todayKey) === 'completed' ? todayKey : addDays(todayKey, -1);
  let guard = 0;
  while (byDate.get(cursor) === 'completed' && guard < 1000) {
    current += 1;
    cursor = addDays(cursor, -1);
    guard += 1;
  }

  // Best streak across sorted completed dates
  const completedDates = Array.from(byDate.entries())
    .filter(([, status]) => status === 'completed')
    .map(([date]) => date)
    .sort();

  let best = 0;
  let run = 0;
  let prev = '';
  for (const date of completedDates) {
    if (prev && addDays(prev, 1) === date) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = date;
  }

  return { current, best, completedCount, trackedCount };
}

export function calculatePrayerDaySummary(log: PrayerLog | undefined): {
  completed: number;
  missed: number;
  untracked: number;
  tracked: number;
  rate: number | null;
} {
  if (!log) {
    return { completed: 0, missed: 0, untracked: 5, tracked: 0, rate: null };
  }
  let completed = 0;
  let missed = 0;
  let untracked = 0;
  for (const key of PRAYER_KEYS) {
    const st = log[key];
    if (st === 'completed') completed += 1;
    else if (st === 'not_completed') missed += 1;
    else untracked += 1;
  }
  const tracked = completed + missed;
  return {
    completed,
    missed,
    untracked,
    tracked,
    rate: tracked > 0 ? Math.round((completed / tracked) * 100) : null,
  };
}

export function calculatePeriodSummary(
  data: Pick<
    LifeOSData,
    | 'tasks'
    | 'habits'
    | 'habitEntries'
    | 'prayerLogs'
    | 'quranLogs'
    | 'studySessions'
    | 'fitnessSessions'
    | 'skillSessions'
    | 'goals'
  >,
  start: string,
  end: string,
  todayKey: string
): PeriodSummary {
  const validDays = excludeFutureDates(getDateRange(start, end), todayKey);
  const validDaySet = new Set(validDays);

  // Tasks inside period (excluding future dates for completion rate)
  const periodTasks = data.tasks.filter((t) => validDaySet.has(t.dueDate));
  const tasksCompleted = periodTasks.filter((t) => t.status === 'completed').length;
  const tasksTracked = periodTasks.filter(
    (t) => t.status === 'completed' || t.status === 'not_completed'
  ).length;
  const taskCompletionRate =
    periodTasks.length > 0 ? Math.round((tasksCompleted / periodTasks.length) * 100) : null;

  // Habits inside period (only actual recorded entries — never invent zeros for missing days)
  const periodHabitEntries = data.habitEntries.filter((e) => validDaySet.has(e.dateKey));
  const habitsCompleted = periodHabitEntries.filter((e) => e.status === 'completed').length;
  const habitsTracked = periodHabitEntries.filter(
    (e) => e.status === 'completed' || e.status === 'not_completed'
  ).length;
  const habitConsistencyRate =
    habitsTracked > 0 ? Math.round((habitsCompleted / habitsTracked) * 100) : null;

  // Quran logs
  const periodQuran = data.quranLogs.filter((q) => validDaySet.has(q.dateKey));
  const quranPages = round1(periodQuran.reduce((sum, q) => sum + (q.pages || 0), 0));
  const quranMinutes = Math.round(
    periodQuran.reduce((sum, q) => sum + (q.durationMinutes || 0), 0)
  );
  const quranDaysLogged = new Set(periodQuran.map((q) => q.dateKey)).size;

  // Prayers — strictly distinguish recorded vs untracked
  const periodPrayers = data.prayerLogs.filter((p) => validDaySet.has(p.dateKey));
  let prayersCompleted = 0;
  let prayersTracked = 0;
  for (const log of periodPrayers) {
    const s = calculatePrayerDaySummary(log);
    prayersCompleted += s.completed;
    prayersTracked += s.tracked;
  }
  const prayerConsistencyRate =
    prayersTracked > 0 ? Math.round((prayersCompleted / prayersTracked) * 100) : null;

  // Study sessions
  const periodStudy = data.studySessions.filter(
    (s) => validDaySet.has(s.dateKey) && s.kind === 'session'
  );
  const studyMinutes = Math.round(
    periodStudy.reduce((sum, s) => sum + (s.durationMinutes || 0), 0)
  );

  // Fitness sessions
  const periodFitness = data.fitnessSessions.filter((f) => validDaySet.has(f.dateKey));
  const fitnessMinutes = Math.round(
    periodFitness.reduce((sum, f) => sum + (f.durationMinutes || 0), 0)
  );

  // Skill sessions
  const periodSkills = data.skillSessions.filter((s) => validDaySet.has(s.dateKey));
  const skillMinutes = Math.round(
    periodSkills.reduce((sum, s) => sum + (s.durationMinutes || 0), 0)
  );

  // Goals average progress (active or completed goals overlapping period)
  const relevantGoals = data.goals.filter(
    (g) => g.startDate <= end && (!g.targetDate || g.targetDate >= start)
  );
  const goalsAverageProgress =
    relevantGoals.length > 0
      ? Math.round(
          relevantGoals.reduce((sum, g) => sum + Math.max(0, Math.min(100, g.progressPercent)), 0) /
            relevantGoals.length
        )
      : null;

  return {
    start,
    end,
    daysCount: validDays.length,
    tasksCompleted,
    tasksTracked,
    tasksTotal: periodTasks.length,
    taskCompletionRate,
    habitsCompleted,
    habitsTracked,
    habitConsistencyRate,
    quranPages,
    quranMinutes,
    quranDaysLogged,
    prayersCompleted,
    prayersTracked,
    prayerConsistencyRate,
    studyMinutes,
    studyHours: round1(studyMinutes / 60),
    studySessionsCount: periodStudy.length,
    fitnessSessionsCount: periodFitness.length,
    fitnessMinutes,
    skillMinutes,
    skillHours: round1(skillMinutes / 60),
    skillSessionsCount: periodSkills.length,
    goalsAverageProgress,
  };
}

export function buildDailySeries(
  data: Pick<
    LifeOSData,
    | 'tasks'
    | 'habitEntries'
    | 'prayerLogs'
    | 'quranLogs'
    | 'studySessions'
    | 'fitnessSessions'
    | 'skillSessions'
  >,
  start: string,
  end: string,
  todayKey: string
) {
  const days = excludeFutureDates(getDateRange(start, end), todayKey);
  return days.map((dateKey) => {
    const dayTasks = data.tasks.filter((t) => t.dueDate === dateKey);
    const tasksDone = dayTasks.filter((t) => t.status === 'completed').length;
    const dayHabits = data.habitEntries.filter((e) => e.dateKey === dateKey);
    const habitsDone = dayHabits.filter((e) => e.status === 'completed').length;
    const habitsTracked = dayHabits.filter(
      (e) => e.status === 'completed' || e.status === 'not_completed'
    ).length;
    const prayerLog = data.prayerLogs.find((p) => p.dateKey === dateKey);
    const pSum = calculatePrayerDaySummary(prayerLog);
    const quranPages = round1(
      data.quranLogs.filter((q) => q.dateKey === dateKey).reduce((s, q) => s + q.pages, 0)
    );
    const studyMinutes = Math.round(
      data.studySessions
        .filter((s) => s.dateKey === dateKey && s.kind === 'session')
        .reduce((s, x) => s + x.durationMinutes, 0)
    );
    const fitnessMinutes = Math.round(
      data.fitnessSessions
        .filter((f) => f.dateKey === dateKey)
        .reduce((s, x) => s + x.durationMinutes, 0)
    );
    const skillMinutes = Math.round(
      data.skillSessions
        .filter((sk) => sk.dateKey === dateKey)
        .reduce((s, x) => s + x.durationMinutes, 0)
    );

    const hasAnyRecord =
      dayTasks.length > 0 ||
      habitsTracked > 0 ||
      pSum.tracked > 0 ||
      quranPages > 0 ||
      studyMinutes > 0 ||
      fitnessMinutes > 0 ||
      skillMinutes > 0;

    return {
      dateKey,
      label: dateKey.slice(5),
      tasksDone,
      tasksTotal: dayTasks.length,
      taskRate: dayTasks.length > 0 ? Math.round((tasksDone / dayTasks.length) * 100) : null,
      habitsDone,
      habitsTracked,
      habitRate: habitsTracked > 0 ? Math.round((habitsDone / habitsTracked) * 100) : null,
      prayersDone: pSum.completed,
      prayersTracked: pSum.tracked,
      prayerRate: pSum.rate,
      quranPages,
      studyMinutes,
      studyHours: round1(studyMinutes / 60),
      fitnessMinutes,
      skillMinutes,
      skillHours: round1(skillMinutes / 60),
      hasAnyRecord,
    };
  });
}

export function comparePeriods(
  current: PeriodSummary,
  previous: PeriodSummary
): PeriodComparisonMetric[] {
  const makeMetric = (
    key: string,
    cur: number | null,
    prev: number | null
  ): PeriodComparisonMetric => {
    if (cur === null || prev === null) {
      return { key, current: cur, previous: prev, delta: null, deltaPercent: null };
    }
    const delta = round1(cur - prev);
    const deltaPercent = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;
    return { key, current: cur, previous: prev, delta, deltaPercent };
  };

  return [
    makeMetric('tasksCompleted', current.tasksCompleted, previous.tasksCompleted),
    makeMetric('taskCompletionRate', current.taskCompletionRate, previous.taskCompletionRate),
    makeMetric('habitConsistencyRate', current.habitConsistencyRate, previous.habitConsistencyRate),
    makeMetric('quranPages', current.quranPages, previous.quranPages),
    makeMetric('prayerConsistencyRate', current.prayerConsistencyRate, previous.prayerConsistencyRate),
    makeMetric('studyHours', current.studyHours, previous.studyHours),
    makeMetric('fitnessSessionsCount', current.fitnessSessionsCount, previous.fitnessSessionsCount),
    makeMetric('skillHours', current.skillHours, previous.skillHours),
  ];
}

export function calculateGoalLiveProgress(
  goal: Goal,
  data: {
    quranLogs: QuranLog[];
    prayerLogs: PrayerLog[];
    studySessions: StudySession[];
    fitnessSessions: FitnessSession[];
    skillSessions: SkillSession[];
    tasks: Task[];
  },
  todayKey: string
): number | null {
  if (goal.linkedArea === 'none' || !goal.targetMetricValue || goal.targetMetricValue <= 0) {
    if (goal.milestones.length > 0) {
      const done = goal.milestones.filter((m) => m.completed).length;
      return Math.round((done / goal.milestones.length) * 100);
    }
    return null;
  }
  const endKey = goal.targetDate && goal.targetDate < todayKey ? goal.targetDate : todayKey;
  const start = goal.startDate;
  if (start > endKey) return 0;

  let value = 0;
  if (goal.linkedArea === 'quran') {
    value = data.quranLogs
      .filter((q) => q.dateKey >= start && q.dateKey <= endKey)
      .reduce((s, q) => s + q.pages, 0);
  } else if (goal.linkedArea === 'prayer') {
    value = data.prayerLogs
      .filter((p) => p.dateKey >= start && p.dateKey <= endKey)
      .reduce((s, p) => s + calculatePrayerDaySummary(p).completed, 0);
  } else if (goal.linkedArea === 'study') {
    value =
      data.studySessions
        .filter((x) => x.kind === 'session' && x.dateKey >= start && x.dateKey <= endKey)
        .reduce((s, x) => s + x.durationMinutes, 0) / 60;
  } else if (goal.linkedArea === 'fitness') {
    value = data.fitnessSessions
      .filter((f) => f.dateKey >= start && f.dateKey <= endKey)
      .length;
  } else if (goal.linkedArea === 'skills') {
    value =
      data.skillSessions
        .filter((sk) => sk.dateKey >= start && sk.dateKey <= endKey)
        .reduce((s, sk) => s + sk.durationMinutes, 0) / 60;
  } else if (goal.linkedArea === 'tasks') {
    value = data.tasks.filter(
      (t) => t.status === 'completed' && t.dueDate >= start && t.dueDate <= endKey
    ).length;
  }

  return Math.min(100, Math.round((value / goal.targetMetricValue) * 100));
}

export function getMonthWeeklyBreakdown(
  data: Pick<
    LifeOSData,
    | 'tasks'
    | 'habits'
    | 'habitEntries'
    | 'prayerLogs'
    | 'quranLogs'
    | 'studySessions'
    | 'fitnessSessions'
    | 'skillSessions'
    | 'goals'
  >,
  monthKey: string,
  todayKey: string,
  weekStartPref: 'monday' | 'saturday' | 'sunday' = 'monday'
): PeriodSummary[] {
  const { start, end } = getMonthRange(monthKey);
  const weeks: PeriodSummary[] = [];
  let cursor = getWeekStart(start, weekStartPref);
  let guard = 0;
  while (cursor <= end && guard < 6) {
    const wEnd = getWeekEnd(cursor, weekStartPref);
    const clampedStart = cursor < start ? start : cursor;
    const clampedEnd = wEnd > end ? end : wEnd;
    weeks.push(calculatePeriodSummary(data, clampedStart, clampedEnd, todayKey));
    cursor = addDays(cursor, 7);
    guard += 1;
  }
  return weeks;
}

export function getMonthlyComparison(
  data: Pick<
    LifeOSData,
    | 'tasks'
    | 'habits'
    | 'habitEntries'
    | 'prayerLogs'
    | 'quranLogs'
    | 'studySessions'
    | 'fitnessSessions'
    | 'skillSessions'
    | 'goals'
  >,
  monthKey: string,
  todayKey: string
) {
  const curRange = getMonthRange(monthKey);
  const prevKey = getPreviousMonthKey(monthKey);
  const prevRange = getMonthRange(prevKey);
  const current = calculatePeriodSummary(data, curRange.start, curRange.end, todayKey);
  const previous = calculatePeriodSummary(data, prevRange.start, prevRange.end, todayKey);
  return { current, previous, prevKey, deltas: comparePeriods(current, previous) };
}

export function buildMissingRecurringTaskDates(
  templateTask: Task,
  existingTasks: Task[],
  dateKeys: string[]
): string[] {
  if (templateTask.recurrence === 'none') return [];
  const groupId = templateTask.recurrenceGroupId || templateTask.id;
  const existingSet = new Set(
    existingTasks
      .filter((t) => t.recurrenceGroupId === groupId || t.id === groupId)
      .map((t) => t.dueDate)
  );
  return dateKeys.filter((dk) => {
    if (dk < templateTask.dueDate) return false;
    if (existingSet.has(dk)) return false;
    if (templateTask.recurrence === 'daily') return true;
    const dow = new Date(`${dk}T12:00:00Z`).getUTCDay();
    if (templateTask.recurrence === 'weekdays') return dow >= 1 && dow <= 5;
    if (templateTask.recurrence === 'weekly') {
      const originDow = new Date(`${templateTask.dueDate}T12:00:00Z`).getUTCDay();
      return dow === originDow;
    }
    return false;
  });
}

export function calculateHabitWindowRate(
  habit: Habit,
  entries: HabitEntry[],
  dateKeys: string[],
  todayKey: string
): { completed: number; tracked: number; rate: number | null } {
  const valid = excludeFutureDates(dateKeys, todayKey);
  const set = new Set(valid);
  const relevant = entries.filter((e) => e.habitId === habit.id && set.has(e.dateKey));
  const completed = relevant.filter((e) => e.status === 'completed').length;
  const tracked = relevant.filter(
    (e) => e.status === 'completed' || e.status === 'not_completed'
  ).length;
  return {
    completed,
    tracked,
    rate: tracked > 0 ? Math.round((completed / tracked) * 100) : null,
  };
}
