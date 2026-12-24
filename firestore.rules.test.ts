import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rules = fs.readFileSync(rulesPath, 'utf-8');

test('default-deny catch-all rule is defined', () => {
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('single-owner OWNER_UID lock checks verified email and blocks placeholder', () => {
  assert.match(rules, /function ownerUid\(\)\s*\{\s*return 'Cg3zFbzyqDUgPr8kRJO2I0vASu72';\s*\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /ownerUid\(\) != 'REPLACE_WITH_YOUR_OWNER_UID'/);
  assert.match(rules, /request\.auth\.uid == ownerUid\(\)/);
  assert.match(rules, /request\.auth\.uid == userId/);
});

test('every collection list rule enforces ownerId check on existing resource', () => {
  const listRules = rules.match(/allow list:[^\n]+/g) ?? [];
  assert.ok(listRules.length >= 16, 'Expected at least 16 collection list rules');
  for (const rule of listRules) {
    if (rule.includes('if false;')) continue;
    assert.match(rule, /isOwner\(userId\)/);
    assert.match(rule, /existing\(\)\.ownerId == request\.auth\.uid/);
  }
});

test('all update rules enforce validation helper, immutability, server time, and affectedKeys', () => {
  const updateRules = rules.match(/allow update:[\s\S]*?;/g) ?? [];
  assert.ok(updateRules.length >= 17, 'Expected at least 17 collection update rules');
  for (const rule of updateRules) {
    assert.match(rule, /isValid[A-Za-z]+\(incoming\(\)\)/);
    assert.match(rule, /isImmutableOwnerAndCreated\(\)/);
    assert.match(rule, /isValidUpdateTimestamp\(\)/);
    assert.match(rule, /affectedKeys\(\)\.hasOnly\(/);
  }
});

test('id validation rejects arbitrary long IDs and enforces safe charset', () => {
  assert.match(rules, /id\.size\(\) <= 128/);
  assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
});

test('dirty dozen structural bounds are enforced', () => {
  assert.match(rules, /focusTaskIds\.size\(\) <= 3/);
  assert.match(rules, /data\.title\.size\(\) <= 200/);
  assert.match(rules, /data\.body\.size\(\) <= 10000/);
  assert.match(rules, /data\.resources\.size\(\) <= 20/);
  assert.match(rules, /data\.milestones\.size\(\) <= 25/);
  assert.match(rules, /data\.nextWeekPriorities\.size\(\) <= 3/);
  assert.match(rules, /val in \['completed', 'not_completed', 'untracked'\]/);
});
