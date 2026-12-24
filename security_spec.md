# Security Specification — MY LIFE OS

## 1. Data Invariants
1. **Single-Owner Lock**: Every read, list, create, update, and delete operation requires `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.uid == ownerUid()`, AND `request.auth.uid == userId` on `/users/{userId}/...`.
2. **Default Deny**: When `ownerUid()` equals `'REPLACE_WITH_YOUR_OWNER_UID'`, no authenticated user can access any collection or document.
3. **Identity Integrity**: Every document under `/users/{userId}/...` must carry `ownerId == request.auth.uid` on create and keep `ownerId` immutable on update.
4. **Strict Keys & Anti-Shadow**: Every `create` verifies both `hasAll(required)` and `hasOnly(allowed)`. Every `update` validates the full document via `isValid[Entity](incoming())` and restricts mutated keys with `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
5. **Temporal Integrity**: `createdAt == request.time` on create; `createdAt == existing().createdAt` and `updatedAt == request.time` on update.
6. **Boundary & ID Poisoning Protection**: All document IDs are validated with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-doc ops. Every string field enforces `.size() <= MAX`. Every list field enforces `.size() <= MAX` and checks element 0 type when non-empty.
7. **PII Isolation**: User profile (`email`, `displayName`) lives strictly at `/users/{userId}` and is readable only by `isOwner(userId)`.
8. **Secure List Queries**: Every `allow list` checks `isOwner(userId) && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read** of `/users/{ownerUid}/tasks` -> `PERMISSION_DENIED`.
2. **Wrong authenticated UID** reading `/users/{ownerUid}/journalEntries` -> `PERMISSION_DENIED`.
3. **Unverified email token** (`email_verified: false`) writing `/users/{ownerUid}/tasks/t1` -> `PERMISSION_DENIED`.
4. **Owner spoofing** on create (`ownerId: "attacker-uid"`) -> `PERMISSION_DENIED`.
5. **Shadow field injection** on create (`isAdmin: true`) -> `PERMISSION_DENIED`.
6. **Shadow field injection** on update (`role: "superadmin"`) -> `PERMISSION_DENIED`.
7. **Immutable field overwrite** (`createdAt` or `ownerId` modified on update) -> `PERMISSION_DENIED`.
8. **Client timestamp forgery** (`createdAt` not equal to `request.time`) -> `PERMISSION_DENIED`.
9. **ID poisoning** (`/users/{ownerUid}/tasks/${'a'.repeat(300)}`) -> `PERMISSION_DENIED`.
10. **Value poisoning** (1MB string in `Task.title` or `JournalEntry.body`) -> `PERMISSION_DENIED`.
11. **Unbounded array injection** (50 items in `DailyLog.focusTaskIds`, max 3) -> `PERMISSION_DENIED`.
12. **Invalid enum / status** (`PrayerLog.fajr: "guessed_done"` or `Task.priority: "urgent"`) -> `PERMISSION_DENIED`.
