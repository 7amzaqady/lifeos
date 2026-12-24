import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeBackup, validateBackupJson } from './backup';
import type { LifeOSData } from '../types/models';

const sampleData: LifeOSData = {
  profile: {
    ownerId: 'u1',
    displayName: 'Tariq',
    timezone: 'Asia/Damascus',
    language: 'ar',
    theme: 'light',
    showHijri: true,
    weekStart: 'monday',
    quranDailyTarget: 4,
  },
  dailyLogs: [],
  tasks: [
    {
      id: 't1',
      ownerId: 'u1',
      title: 'Test Task',
      category: 'study',
      dueDate: '2026-12-24',
      priority: 'high',
      status: 'completed',
      recurrence: 'none',
    },
  ],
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

test('serializeBackup and validateBackupJson round-trip cleanly', () => {
  const json = serializeBackup(sampleData);
  const res = validateBackupJson(json);
  assert.equal(res.valid, true);
  assert.equal(res.recordCount, 1);
  assert.equal(res.payload?.data.tasks[0].dueDate, '2026-12-24');
});

test('validateBackupJson rejects invalid JSON and foreign apps', () => {
  assert.equal(validateBackupJson('{bad').valid, false);
  assert.equal(validateBackupJson('{"app":"OTHER","schemaVersion":1,"data":{}}').valid, false);
  assert.equal(
    validateBackupJson('{"app":"MY LIFE OS","schemaVersion":99,"data":{}}').valid,
    false
  );
  assert.equal(
    validateBackupJson('{"app":"MY LIFE OS","schemaVersion":1,"data":{"tasks":[{}]}}').valid,
    false
  );
});
