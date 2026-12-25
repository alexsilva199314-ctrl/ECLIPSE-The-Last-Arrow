# Firestore Security Specification — ECLIPSE: The Last Arrow

## 1. Data Invariants
1. **Collection Scope**: Only `/leaderboard/{entryId}` and `/boss_rush_leaderboard/{entryId}` are readable/creatable. All other paths are denied by a top-level default-deny rule.
2. **Anonymous Public Read & Create Without PII**: Leaderboard entries store zero PII or user account identifiers — only `playerName`, `countryCode`, `completionTimeSeconds` (or `totalTimeMs` + `bossTimesMs`), `deaths`, and server-enforced `createdAt`. `list` queries are enforced on `resource.data.completionTimeSeconds >= 1` (campaign) and `resource.data.totalTimeMs >= 1000` (Boss Rush).
3. **Strict Schema & Bounds (`/leaderboard`)**: Exact 5 keys (`hasAll` + `hasOnly` — no `userId` or shadow fields), `playerName` 2–24 chars matching safe printable text (no leading/trailing whitespace abuse or control chars), `countryCode` matching `^[A-Z]{2}$`, `completionTimeSeconds` integer `1..360000`, `deaths` integer `0..99999`, `createdAt == request.time`.
4. **Strict Schema & Bounds (`/boss_rush_leaderboard`)**: Exact 6 keys (`hasAll` + `hasOnly` — no `userId` or shadow fields), `playerName` 2–24 chars, `countryCode` matching `^[A-Z]{2}$`, `totalTimeMs` integer `1000..360000000`, `bossTimesMs` map containing ONLY the exact 12 canonical BossId keys where every single value is an integer `100..36000000`, `deaths` integer `0..99999`, `createdAt == request.time`.
5. **Path ID Hardening**: Document ID `entryId` must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
6. **Immutability**: Once recorded, leaderboard entries in both collections cannot be updated or deleted by clients (`allow update, delete: if false;`).

## 2. Adversarial Payloads (Must All Be Denied)
1. **Shadow Field Injection**: Extra top-level field `isAdmin: true` or `userId: "abc"` OR extra key inside `bossTimesMs` -> DENIED (`hasOnly`).
2. **Missing Required Field**: Missing `countryCode`, `deaths`, `bossTimesMs`, or any single boss inside `bossTimesMs` -> DENIED (`hasAll`).
3. **Player Name Too Short / Empty**: `playerName: "A"` -> DENIED (`size() >= 2`).
4. **Player Name Resource Poisoning**: `playerName` of 500 chars -> DENIED (`size() <= 24`).
5. **Invalid Country Code**: `countryCode: "brazil"` or `"br"` -> DENIED (`^[A-Z]{2}$`).
6. **Zero / Negative Time**: `completionTimeSeconds: 0` or `totalTimeMs: 500` -> DENIED.
7. **Invalid Boss Split**: `bossTimesMs.guardian: 50` or string -> DENIED.
8. **Out-of-Bounds Deaths**: `deaths: -1` or `deaths: 100000` -> DENIED.
9. **Client-Forged Timestamp**: `createdAt` != `request.time` -> DENIED (`== request.time`).
10. **Malformed Document ID**: `entryId = "bad/id$123"` or `> 128` chars -> DENIED (`isValidId`).
11. **Tampering Update / Delete**: Any `update` or `delete` on an existing entry in either collection -> DENIED (`allow update, delete: if false`).
12. **Arbitrary Collection Access**: Read or write to any path outside `/leaderboard` or `/boss_rush_leaderboard` -> DENIED (default-deny).
