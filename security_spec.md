# VickyDaymarkSystem Security Specification

## 1. Data Invariants
- **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`entries`, `schedule`, `daySheet`, `tomorrowTasks`, `routines`) belongs exclusively to `userId`. Only the authenticated owner with `request.auth.uid == userId` and `request.auth.token.email_verified == true` may read or write.
- **PII Isolation**: `email` lives strictly inside `/users/{userId}`, which is never readable by any other authenticated or unauthenticated user (`allow list: if false` on `/users`).
- **Master Gate**: Subcollection creates require the parent `/users/{userId}` document to exist.
- **Immutable Fields**: `ownerId` and `createdAt` can never be mutated after creation; `date` on a `JournalEntry` must match its document ID (`entryId`) and cannot change.
- **Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time`.
- **No Shadow Fields**: Every `create` enforces `hasAll` + `hasOnly`, and every `update` enforces `affectedKeys().hasOnly(...)` along with full `isValid[Entity](incoming())` checks.
- **Bounded Lists & Strings**: Every string has explicit `.size()` bounds; `taskItems` is capped at 80 entries and validated on the first element. No base64 images are stored in Firestore.
- **Path Hardening**: All document IDs are validated with `^[a-zA-Z0-9_\-]+$` and max length 128.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get /users/userA/entries/2026-12-29`.
2. **Global user listing**: User A attempts `list /users`.
3. **Unverified email write**: User A with `email_verified: false` attempts `create /users/userA/schedule/evt1`.
4. **Owner spoofing**: User A attempts `create /users/userA/schedule/evt1` with `ownerId: "userB"`.
5. **Shadow field injection**: User A attempts `create /users/userA/tomorrowTasks/t1` with extra field `isAdmin: true`.
6. **Client timestamp forgery**: User A attempts `create /users/userA/daySheet/r1` with `createdAt: "2020-01-01T00:00:00Z"`.
7. **ID poisoning**: User A attempts `create /users/userA/schedule/<150-char-invalid-id>`.
8. **Value poisoning on update**: User A attempts `update /users/userA/schedule/evt1` setting `title` to a 5,000-character string or boolean.
9. **Immutable owner mutation**: User A attempts `update /users/userA/entries/2026-12-29` changing `ownerId`.
10. **Enum bypass**: User A attempts `create /users/userA/schedule/evt1` with `cat: "hacked"` or `source: "spoof"`.
11. **Oversized array**: User A attempts `create /users/userA/entries/2026-12-29` with `taskItems` containing 120 items.
12. **Date mismatch**: User A attempts `create /users/userA/entries/2026-12-29` with `date: "2026-01-01"`.
