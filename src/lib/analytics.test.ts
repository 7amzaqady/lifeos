import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMissingRecurringTaskDates,
  calculateHabitStreaks,
  calculatePeriodSummary,
  calculatePrayerDaySummary,
  comparePeriods,
} from './analytics';
import type { HabitEntry, PrayerLog, Task } from '../types/models';

test('prayer summary keeps untracked prayers separate from completed and missed', () => {
  const log: PrayerLog = {
    id: '2026-12-24',
    ownerId: 'u1',
    dateKey: '2026-12-24',
    fajr: 'completed',
    dhuhr: 'completed',
    asr: 'not_completed',
    maghrib: 'untracked',
    isha: 'untracked',
  };
  const s = calculatePrayerDaySummary(log);
  assert.equal(s.completed, 2);
  assert.equal(s.missed, 1);
  assert.equal(s.untracked, 2);
  assert.equal(s.tracked, 3);
  assert.equal(s.rate, 67);

  const empty = calculatePrayerDaySummary(undefined);
  assert.equal(empty.rate, null);
  assert.equal(empty.untracked, 5);
});

test('habit streak calculates current and best streaks without punishing untracked today', () => {
  const entries: HabitEntry[] = [
    { id: '1', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-18', status: 'completed' },
    { id: '2', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-19', status: 'completed' },
    { id: '3', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-20', status: 'completed' },
    { id: '4', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-21', status: 'not_completed' },
    { id: '5', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-22', status: 'completed' },
    { id: '6', ownerId: 'u1', habitId: 'h1', dateKey: '2026-12-23', status: 'completed' },
  ];
  const s = calculateHabitStreaks('h1', entries, '2026-12-24');
  assert.equal(s.current, 2);
  assert.equal(s.best, 3);
  assert.equal(s.completedCount, 5);
  assert.equal(s.trackedCount, 6);
});

test('period summary excludes future dates and returns null rates when no data exists', () => {
  const empty = calculatePeriodSummary(
    {
      tasks: [],
      habits: [],
      habitEntries: [],
      prayerLogs: [],
      quranLogs: [],
      studySessions: [],
      fitnessSessions: [],
      skillSessions: [],
      goals: [],
    },
    '2026-12-21',
    '2026-12-27',
    '2026-12-24'
  );
  assert.equal(empty.daysCount, 4);
  assert.equal(empty.taskCompletionRate, null);
  assert.equal(empty.habitConsistencyRate, null);
  assert.equal(empty.prayerConsistencyRate, null);
  assert.equal(empty.goalsAverageProgress, null);
});

test('period summary aggregates real logs and compares two periods accurately', () => {
  const tasks: Task[] = [
    {
      id: 't1',
      ownerId: 'u1',
      title: 'Read',
      category: 'study',
      dueDate: '2026-12-22',
      priority: 'high',
      status: 'completed',
      recurrence: 'none',
    },
    {
      id: 't2',
      ownerId: 'u1',
      title: 'Future task',
      category: 'study',
      dueDate: '2026-12-26',
      priority: 'medium',
      status: 'completed',
      recurrence: 'none',
    },
  ];
  const cur = calculatePeriodSummary(
    {
      tasks,
      habits: [],
      habitEntries: [],
      prayerLogs: [],
      quranLogs: [{ id: 'q1', ownerId: 'u1', dateKey: '2026-12-23', surahName: 'الكهف', pages: 6, durationMinutes: 25 }],
      studySessions: [{ id: 's1', ownerId: 'u1', dateKey: '2026-12-23', subjectId: 'sub1', subjectName: 'Math', durationMinutes: 120, topic: 'Algebra', kind: 'session', status: 'completed' }],
      fitnessSessions: [{ id: 'f1', ownerId: 'u1', dateKey: '2026-12-23', activityType: 'Walk', durationMinutes: 30 }],
      skillSessions: [],
      goals: [],
    },
    '2026-12-21',
    '2026-12-27',
    '2026-12-24'
  );
  assert.equal(cur.tasksTotal, 1); // future task excluded
  assert.equal(cur.tasksCompleted, 1);
  assert.equal(cur.quranPages, 6);
  assert.equal(cur.studyHours, 2);

  const prev = calculatePeriodSummary(
    {
      tasks: [],
      habits: [],
      habitEntries: [],
      prayerLogs: [],
      quranLogs: [{ id: 'q0', ownerId: 'u1', dateKey: '2026-12-15', surahName: 'يس', pages: 4, durationMinutes: 20 }],
      studySessions: [],
      fitnessSessions: [],
      skillSessions: [],
      goals: [],
    },
    '2026-12-14',
    '2026-12-20',
    '2026-12-24'
  );
  const diff = comparePeriods(cur, prev);
  const quranDelta = diff.find((d) => d.key === 'quranPages');
  assert.equal(quranDelta?.delta, 2);
  assert.equal(quranDelta?.deltaPercent, 50);
});

test('recurring task generator skips existing dates and preserves history', () => {
  const origin: Task = {
    id: 'orig',
    ownerId: 'u1',
    title: 'Daily Review',
    category: 'personal',
    dueDate: '2026-12-21',
    priority: 'medium',
    status: 'completed',
    recurrence: 'daily',
    recurrenceGroupId: 'orig',
  };
  const existing: Task[] = [
    origin,
    { ...origin, id: 'd2', dueDate: '2026-12-22', status: 'not_completed' },
  ];
  const missing = buildMissingRecurringTaskDates(origin, existing, [
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
  ]);
  assert.deepEqual(missing, ['2026-12-23', '2026-12-24']);
});
