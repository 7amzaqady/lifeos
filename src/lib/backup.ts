import type { LifeOSData } from '../types/models';

export const BACKUP_SCHEMA_VERSION = 1;

export interface LifeOSBackupPayload {
  app: 'MY LIFE OS';
  schemaVersion: number;
  exportedAt: string;
  data: Omit<LifeOSData, 'profile'> & {
    profile: LifeOSData['profile'];
  };
}

const COLLECTION_KEYS: Array<keyof Omit<LifeOSData, 'profile'>> = [
  'dailyLogs',
  'tasks',
  'taskTemplates',
  'habits',
  'habitEntries',
  'prayerLogs',
  'quranLogs',
  'studySubjects',
  'studySessions',
  'fitnessSessions',
  'skills',
  'skillSessions',
  'goals',
  'weeklyReviews',
  'monthlyReviews',
  'journalEntries',
];

function stripTimestamps<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'createdAt' || k === 'updatedAt') continue;
    out[k] = v;
  }
  return out;
}

export function serializeBackup(data: LifeOSData): string {
  const cleanedData: Record<string, unknown> = {
    profile: data.profile ? stripTimestamps(data.profile as unknown as Record<string, unknown>) : null,
  };
  for (const key of COLLECTION_KEYS) {
    cleanedData[key] = (data[key] || []).map((item) =>
      stripTimestamps(item as unknown as Record<string, unknown>)
    );
  }
  const payload: LifeOSBackupPayload = {
    app: 'MY LIFE OS',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: cleanedData as LifeOSBackupPayload['data'],
  };
  return JSON.stringify(payload, null, 2);
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: LifeOSBackupPayload;
  recordCount: number;
}

export function validateBackupJson(rawJson: string): BackupValidationResult {
  if (!rawJson || rawJson.trim().length === 0) {
    return { valid: false, error: 'Empty backup file.', recordCount: 0 };
  }
  if (rawJson.length > 5_000_000) {
    return { valid: false, error: 'Backup file exceeds 5 MB limit.', recordCount: 0 };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.', recordCount: 0 };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup root must be an object.', recordCount: 0 };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'MY LIFE OS') {
    return { valid: false, error: 'File is not a valid MY LIFE OS backup.', recordCount: 0 };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { valid: false, error: 'Unsupported backup schema version.', recordCount: 0 };
  }
  if (!obj.data || typeof obj.data !== 'object') {
    return { valid: false, error: 'Backup is missing the data section.', recordCount: 0 };
  }

  const data = obj.data as Record<string, unknown>;
  let recordCount = 0;

  for (const key of COLLECTION_KEYS) {
    const arr = data[key];
    if (arr === undefined) continue;
    if (!Array.isArray(arr)) {
      return { valid: false, error: `Collection "${key}" must be an array.`, recordCount: 0 };
    }
    if (arr.length > 2000) {
      return {
        valid: false,
        error: `Collection "${key}" exceeds maximum import limit of 2000 records.`,
        recordCount: 0,
      };
    }
    for (const item of arr) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
        return {
          valid: false,
          error: `Collection "${key}" contains a record without a valid string id.`,
          recordCount: 0,
        };
      }
      recordCount += 1;
    }
  }

  return {
    valid: true,
    payload: parsed as LifeOSBackupPayload,
    recordCount,
  };
}

export { COLLECTION_KEYS };
