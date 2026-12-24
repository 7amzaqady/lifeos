export const DEFAULT_TIMEZONE = 'Asia/Damascus';

export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getZonedParts(date: Date, timezone: string): DateParts {
  const safeTz = validateTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const read = (type: string): number => {
    const found = parts.find((p) => p.type === type);
    return found ? Number(found.value) : 0;
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

export function validateTimezone(tz: string): string {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function toDateKey(date: Date, timezone: string = DEFAULT_TIMEZONE): string {
  const p = getZonedParts(date, timezone);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function getTodayKey(timezone: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return toDateKey(now, timezone);
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function formatDateKeyFromUTC(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatDateKeyFromUTC(dt);
}

export function diffDays(startKey: string, endKey: string): number {
  const a = parseDateKey(startKey).getTime();
  const b = parseDateKey(endKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function getDayOfWeekUTC(dateKey: string): number {
  // 0 = Sunday, 1 = Monday ... 6 = Saturday
  return parseDateKey(dateKey).getUTCDay();
}

export function getWeekStart(
  dateKey: string,
  weekStart: 'monday' | 'saturday' | 'sunday' = 'monday'
): string {
  const dow = getDayOfWeekUTC(dateKey);
  if (weekStart === 'saturday') {
    const offset = (dow + 1) % 7;
    return addDays(dateKey, -offset);
  }
  if (weekStart === 'sunday') {
    return addDays(dateKey, -dow);
  }
  // Monday default
  const offset = dow === 0 ? 6 : dow - 1;
  return addDays(dateKey, -offset);
}

export function getWeekEnd(
  dateKey: string,
  weekStart: 'monday' | 'saturday' | 'sunday' = 'monday'
): string {
  return addDays(getWeekStart(dateKey, weekStart), 6);
}

export function getDateRange(startKey: string, endKey: string): string[] {
  if (startKey > endKey) return [];
  const days: string[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 400) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function getMonthRange(monthKey: string): { start: string; end: string; days: string[] } {
  const [y, m] = monthKey.split('-').map(Number);
  const start = `${y}-${pad2(m)}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const end = `${y}-${pad2(m)}-${pad2(lastDay)}`;
  return { start, end, days: getDateRange(start, end) };
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 2, 1));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`;
}

export function isFutureDate(dateKey: string, todayKey: string): boolean {
  return dateKey > todayKey;
}

export function excludeFutureDates(dateKeys: string[], todayKey: string): string[] {
  return dateKeys.filter((d) => d <= todayKey);
}

export function formatClock(date: Date, timezone: string): string {
  const p = getZonedParts(date, timezone);
  return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

export function formatWeekday(dateKey: string, lang: 'ar' | 'en'): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SY' : 'en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortWeekday(dateKey: string, lang: 'ar' | 'en'): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SY' : 'en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatGregorianDate(dateKey: string, lang: 'ar' | 'en'): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatHijriDate(dateKey: string, lang: 'ar' | 'en'): string {
  const dt = parseDateKey(dateKey);
  try {
    return new Intl.DateTimeFormat(
      lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-US-u-ca-islamic-umalqura',
      {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      }
    ).format(dt);
  } catch {
    // Offline fallback using standard islamic calendar
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-ca-islamic' : 'en-u-ca-islamic', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  }
}

export function msUntilNextLocalMidnight(now: Date, timezone: string): number {
  const p = getZonedParts(now, timezone);
  const secondsPassed = p.hour * 3600 + p.minute * 60 + p.second;
  const remaining = Math.max(1, 86400 - secondsPassed);
  return remaining * 1000 + 250;
}

export function doesRecurrenceApplyOnDate(
  recurrence: 'none' | 'daily' | 'weekdays' | 'weekly',
  originDateKey: string,
  targetDateKey: string
): boolean {
  if (targetDateKey < originDateKey) return false;
  if (recurrence === 'none') return targetDateKey === originDateKey;
  if (recurrence === 'daily') return true;
  if (recurrence === 'weekdays') {
    const dow = getDayOfWeekUTC(targetDateKey);
    return dow >= 1 && dow <= 5;
  }
  if (recurrence === 'weekly') {
    return getDayOfWeekUTC(originDateKey) === getDayOfWeekUTC(targetDateKey);
  }
  return false;
}

export function makeSafeId(prefix: string = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function isValidDateKeyFormat(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export const COMMON_TIMEZONES = [
  'Asia/Damascus',
  'Asia/Riyadh',
  'Asia/Amman',
  'Asia/Beirut',
  'Asia/Baghdad',
  'Asia/Dubai',
  'Africa/Cairo',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Asia/Kuala_Lumpur',
  'UTC',
];
