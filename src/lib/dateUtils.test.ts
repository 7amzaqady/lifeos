import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  doesRecurrenceApplyOnDate,
  excludeFutureDates,
  getDateRange,
  getMonthRange,
  getPreviousMonthKey,
  getWeekEnd,
  getWeekStart,
  msUntilNextLocalMidnight,
  toDateKey,
} from './dateUtils';

test('toDateKey honors Asia/Damascus timezone across UTC midnight', () => {
  // 2026-12-24 22:30 UTC is 2026-12-25 01:30 in Asia/Damascus (UTC+3)
  const dt = new Date('2026-12-24T22:30:00Z');
  assert.equal(toDateKey(dt, 'UTC'), '2026-12-24');
  assert.equal(toDateKey(dt, 'Asia/Damascus'), '2026-12-25');
});

test('week starts on Monday and ends on Sunday by default', () => {
  // 2026-12-27 is a Sunday
  assert.equal(getWeekStart('2026-12-27', 'monday'), '2026-12-21');
  assert.equal(getWeekEnd('2026-12-27', 'monday'), '2026-12-27');
  // 2026-12-21 is a Monday
  assert.equal(getWeekStart('2026-12-21', 'monday'), '2026-12-21');
  assert.equal(getWeekEnd('2026-12-21', 'monday'), '2026-12-27');
});

test('getMonthRange and getPreviousMonthKey handle year boundaries', () => {
  const jan = getMonthRange('2027-01');
  assert.equal(jan.start, '2027-01-01');
  assert.equal(jan.end, '2027-01-31');
  assert.equal(jan.days.length, 31);
  assert.equal(getPreviousMonthKey('2027-01'), '2026-12');
});

test('excludeFutureDates removes dates after todayKey', () => {
  const range = getDateRange('2026-12-22', '2026-12-26');
  assert.deepEqual(excludeFutureDates(range, '2026-12-24'), [
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
  ]);
});

test('recurrence rules evaluate daily, weekdays, and weekly accurately', () => {
  assert.equal(doesRecurrenceApplyOnDate('daily', '2026-12-21', '2026-12-25'), true);
  assert.equal(doesRecurrenceApplyOnDate('daily', '2026-12-21', '2026-12-20'), false);
  // 2026-12-26 is Saturday
  assert.equal(doesRecurrenceApplyOnDate('weekdays', '2026-12-21', '2026-12-26'), false);
  assert.equal(doesRecurrenceApplyOnDate('weekdays', '2026-12-21', '2026-12-24'), true);
  // Weekly Monday
  assert.equal(doesRecurrenceApplyOnDate('weekly', '2026-12-21', '2026-12-28'), true);
  assert.equal(doesRecurrenceApplyOnDate('weekly', '2026-12-21', '2026-12-29'), false);
});

test('msUntilNextLocalMidnight returns positive remaining ms', () => {
  const dt = new Date('2026-12-24T20:59:50Z'); // 23:59:50 Damascus
  const ms = msUntilNextLocalMidnight(dt, 'Asia/Damascus');
  assert.ok(ms > 9000 && ms < 12000);
});

test('addDays crosses month and year boundaries cleanly', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
});
