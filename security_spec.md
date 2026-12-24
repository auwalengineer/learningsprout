# Security Specification: PhonicsSprout

## Data Invariants
1. Every `/families/{familyId}` document must have `familyId == request.auth.uid` and `ownerId == request.auth.uid`.
2. Every `/families/{familyId}/profiles/{profileId}` document must belong to an existing `/families/{familyId}` owned by `request.auth.uid`, with `ownerId == request.auth.uid`.
3. Every `/families/{familyId}/profiles/{profileId}/quizResults/{resultId}` record must belong to an existing parent `ChildProfile` owned by `request.auth.uid`, and is immutable once created.
3a. Every `/families/{familyId}/profiles/{profileId}/speechAttempts/{attemptId}` record follows the same rules as `quizResults`: owned parent profile, exact keys, bounded values (`target` 1-20 chars, `accuracy` 0-100, `weakGrapheme` null or 1-3 chars, `source` in letter/word/join/quiz/spell), immutable once created. No audio is stored.
4. All string IDs (`familyId`, `profileId`, `resultId`, `attemptId`, `ownerId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
5. All bounded arrays (`completedLessonIds <= 200`, `unlockedBadgeIds <= 50`, `masteredWords <= 300`) enforce size caps and first-element type validation.
6. All `createdAt` / `updatedAt` timestamps must equal `request.time`.

## The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Read/Write**: Read or write `/families/user1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/families/user1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Family Create**: User `attacker` attempts to create `/families/victim` or set `ownerId: "victim"` -> `PERMISSION_DENIED`.
4. **Ghost Field Injection (Shadow Update)**: Update profile with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Orphaned Child Profile**: Create `/families/user1/profiles/p1` before `/families/user1` exists -> `PERMISSION_DENIED`.
6. **Cross-Family Profile Read/List**: User `user2` queries `list` on `/families/user1/profiles` -> `PERMISSION_DENIED`.
7. **OwnerId Mutation on Update**: Owner attempts to change `ownerId` on an existing `ChildProfile` -> `PERMISSION_DENIED`.
8. **Timestamp Forgery**: Create or update profile with client-forged `createdAt` != `request.time` -> `PERMISSION_DENIED`.
9. **Resource Exhaustion / 1MB String Poisoning**: Set profile `name` to a 500-character string -> `PERMISSION_DENIED`.
10. **Array Overflow Attack**: Submit `unlockedBadgeIds` with 51 elements -> `PERMISSION_DENIED`.
11. **Value Type Poisoning**: Update `stars` to `"999999"` (string instead of number) or `-5` -> `PERMISSION_DENIED`.
12. **Immutable QuizResult Tampering**: Attempt to `update` or `delete` an existing `quizResults` document -> `PERMISSION_DENIED`.
