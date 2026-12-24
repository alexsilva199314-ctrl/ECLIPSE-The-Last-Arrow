# Firestore Security Specification — ECLIPSE: The Last Arrow

## 1. Data Invariants
1. **Collection Scope**: Only `/leaderboard/{entryId}` and `/boss_rush_leaderboard/{entryId}` are readable/creatable. All other paths are denied by a top-level default-deny rule.
2. **Public Read Without PII**: Leaderboard entries contain zero PII (`playerName`, `countryCode`, `completionTimeSeconds` / `totalTimeMs` + `bossTimesMs`, `deaths`, `userId`, `createdAt`). `list` queries are enforced on `resource.data.completionTimeSeconds >= 1` (campaign) and `resource.data.totalTimeMs >= 1000` (Boss Rush).
3. **Verified Identity on Create**: Creating any leaderboard entry requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`) and `incoming().userId == request.auth.uid`.
4. **Strict Schema & Bounds (`/leaderboard`)**: Exact 6 keys (`hasAll` + `hasOnly`), `playerName` 2–24 chars, `countryCode` matching `^[A-Z]{2}$`, `completionTimeSeconds` integer `1..360000`, `deaths` integer `0..99999`, `createdAt == request.time`.
5. **Strict Schema & Bounds (`/boss_rush_leaderboard`)**: Exact 7 keys (`hasAll` + `hasOnly`), `playerName` 2–24 chars, `countryCode` matching `^[A-Z]{2}$`, `totalTimeMs` integer `1000..360000000`, `bossTimesMs` map containing ONLY the exact 12 canonical BossId keys where every single value is an integer `100..36000000`, `deaths` integer `0..99999`, `createdAt == request.time`.
6. **Path ID Hardening**: Document ID `entryId` must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
7. **Immutability**: Once recorded, leaderboard entries in both collections cannot be updated or deleted by clients (`allow update, delete: if false;`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Create**: Valid body with `auth = null` -> DENIED.
2. **Unverified Email Create**: Valid body with `auth.token.email_verified = false` -> DENIED.
3. **Identity Spoofing**: `userId: "someone-else"` != `request.auth.uid` -> DENIED.
4. **Shadow Field Injection**: Extra top-level field `isAdmin: true` OR extra key inside `bossTimesMs` -> DENIED (`hasOnly`).
5. **Missing Required Field**: Missing `countryCode`, `deaths`, `bossTimesMs`, or any single boss inside `bossTimesMs` -> DENIED (`hasAll`).
6. **Player Name Too Short / Empty**: `playerName: "A"` -> DENIED (`size() >= 2`).
7. **Player Name Resource Poisoning**: `playerName` of 500 chars -> DENIED (`size() <= 24`).
8. **Invalid Country Code**: `countryCode: "brazil"` or `"br"` -> DENIED (`^[A-Z]{2}$`).
9. **Zero / Negative Time or Invalid Boss Split**: `completionTimeSeconds: 0`, `totalTimeMs: 500`, or `bossTimesMs.guardian: 0` / string -> DENIED.
10. **Client-Forged Timestamp**: `createdAt` != `request.time` -> DENIED (`== request.time`).
11. **Malformed Document ID**: `entryId = "bad/id$123"` or `> 128` chars -> DENIED (`isValidId`).
12. **Tampering Update / Delete**: Any `update` or `delete` on an existing entry in either collection -> DENIED (`allow update, delete: if false`).
