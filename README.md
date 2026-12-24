# MY LIFE OS

A private, single-owner personal life management web application built with **React + TypeScript + Tailwind CSS**, **Firebase Authentication (Google Sign-In)**, and **Cloud Firestore**.

## Core Modules
1. **Dashboard**: Live digital clock (`Asia/Damascus` default), Gregorian & optional Hijri date, compact Monday-first weekly calendar, Daily Overview metrics, Today's Focus (up to 3 priorities), and 5 Life Areas overview.
2. **Daily Tasks**: Full CRUD, search/filter/sort, 3-state tracking (`completed`, `not_completed`, `untracked`), recurring tasks that preserve past history, and reusable task templates.
3. **Habits**: Custom habit tracking with starter suggestions, active/inactive toggle without losing history, Monday-first weekly matrix, current & best streaks.
4. **Quran & Prayer**: 114-surah reading & memorization logger, personal daily page target, weekly/monthly statistics, and a quiet 5-prayer daily tracker that keeps untracked entries separate.
5. **Study**: Subjects, assignments, study sessions, subject-hours chart, and a tab-inactive-resilient live timer (`Date.now()` timestamp deltas).
6. **Fitness**: Simple physical activity tracking focused on consistency and well-being (no weight, calorie, or appearance tracking).
7. **Skills Development**: Skills, objectives, resource links, progress bars, and learning session logs.
8. **Goals**: Daily, weekly, monthly, and long-term goals with interactive milestones and optional automatic linking to real logs.
9. **Analytics & Reviews**: Multi-range charts (`7d`, `30d`, `90d`, `6m`, custom), period-over-period comparisons, Monday–Sunday **Weekly Review**, and **Monthly Review** saved in Firestore.
10. **Personal Journal**: Private journal entries with search and date filtering.
11. **Settings**: Timezone, Arabic (RTL) / English (LTR), Light / Dark mode, Hijri toggle, week start preference, JSON backup export/import, and explicit confirmed wipe.

---

## Mandatory First-Time Owner Authorization Setup

This app is strictly locked down to **one single Firebase Authentication UID**. Until configured, all Firestore reads and writes are denied both in the UI and in `firestore.rules`.

1. **Launch the app** and click **Sign in with Google**.
2. On the **First-Time Owner Setup** screen, click **Copy UID** to copy your Firebase Auth UID.
3. Open **`src/config/owner.ts`** and replace:
   ```ts
   export const OWNER_UID: string = 'REPLACE_WITH_YOUR_OWNER_UID';
   ```
   with your exact UID.
4. Open **`firestore.rules`** and replace:
   ```js
   function ownerUid() {
     return 'REPLACE_WITH_YOUR_OWNER_UID';
   }
   ```
   with the exact same UID.
5. **Redeploy `firestore.rules`** to your Firebase project (`firebase deploy --only firestore:rules` or via AI Studio Firebase deployment).
6. Reload the app. Any other Google account signing in will see an **Access Denied** screen and receive `PERMISSION_DENIED` from Firestore.

> **Security Note**: Review and verify `firestore.rules` before publishing or sharing the app URL.

---

## Firestore Data Structure

All data is scoped under `/users/{ownerUid}`:
- `/users/{userId}` — Profile & preferences
- `/users/{userId}/dailyLogs/{dateKey}`
- `/users/{userId}/tasks/{taskId}`
- `/users/{userId}/taskTemplates/{templateId}`
- `/users/{userId}/habits/{habitId}`
- `/users/{userId}/habitEntries/{entryId}`
- `/users/{userId}/prayerLogs/{dateKey}`
- `/users/{userId}/quranLogs/{logId}`
- `/users/{userId}/studySubjects/{subjectId}`
- `/users/{userId}/studySessions/{sessionId}`
- `/users/{userId}/fitnessSessions/{sessionId}`
- `/users/{userId}/skills/{skillId}`
- `/users/{userId}/skillSessions/{sessionId}`
- `/users/{userId}/goals/{goalId}`
- `/users/{userId}/weeklyReviews/{weekKey}`
- `/users/{userId}/monthlyReviews/{monthKey}`
- `/users/{userId}/journalEntries/{entryId}`

## Development & Verification

```bash
npm install
npm run lint
npm run build
npx --yes tsx --test src/lib/dateUtils.test.ts src/lib/analytics.test.ts src/lib/backup.test.ts firestore.rules.test.ts
```
