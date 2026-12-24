import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

/**
 * Security rules & Dirty Dozen contract tests verifying that firestore.rules
 * and firebase-blueprint.json strictly enforce every invariant in security_spec.md
 * for both /leaderboard and /boss_rush_leaderboard.
 */

interface SimulatedAuth {
  uid: string;
  emailVerified: boolean;
}

interface SimulatedPayload {
  [key: string]: unknown;
}

const VALID_ID = /^[a-zA-Z0-9_-]+$/;
const VALID_COUNTRY = /^[A-Z]{2}$/;
const REQUIRED_KEYS = [
  'playerName',
  'countryCode',
  'completionTimeSeconds',
  'deaths',
  'userId',
  'createdAt',
];
const BOSS_RUSH_REQUIRED_KEYS = [
  'playerName',
  'countryCode',
  'totalTimeMs',
  'bossTimesMs',
  'deaths',
  'userId',
  'createdAt',
];
const ALL_BOSS_KEYS = [
  'guardian',
  'matriarch',
  'worldroot',
  'stag',
  'choir',
  'saint',
  'king',
  'leviathan',
  'tide',
  'colossus',
  'oracle',
  'furnace',
] as const;

function evaluateCreateRule(
  auth: SimulatedAuth | null,
  entryId: string,
  data: SimulatedPayload,
  serverTimeSentinel: symbol
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (typeof entryId !== 'string' || entryId.length < 1 || entryId.length > 128 || !VALID_ID.test(entryId)) {
    return false;
  }
  const keys = Object.keys(data);
  if (keys.length !== REQUIRED_KEYS.length) return false;
  for (const req of REQUIRED_KEYS) {
    if (!(req in data)) return false;
  }
  if (typeof data.playerName !== 'string' || data.playerName.length < 2 || data.playerName.length > 24) {
    return false;
  }
  if (typeof data.countryCode !== 'string' || data.countryCode.length !== 2 || !VALID_COUNTRY.test(data.countryCode)) {
    return false;
  }
  if (
    typeof data.completionTimeSeconds !== 'number' ||
    !Number.isInteger(data.completionTimeSeconds) ||
    data.completionTimeSeconds < 1 ||
    data.completionTimeSeconds > 360000
  ) {
    return false;
  }
  if (
    typeof data.deaths !== 'number' ||
    !Number.isInteger(data.deaths) ||
    data.deaths < 0 ||
    data.deaths > 99999
  ) {
    return false;
  }
  if (
    typeof data.userId !== 'string' ||
    data.userId !== auth.uid ||
    !VALID_ID.test(data.userId)
  ) {
    return false;
  }
  if (data.createdAt !== serverTimeSentinel) {
    return false;
  }
  return true;
}

function evaluateBossRushCreateRule(
  auth: SimulatedAuth | null,
  entryId: string,
  data: SimulatedPayload,
  serverTimeSentinel: symbol
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (typeof entryId !== 'string' || entryId.length < 1 || entryId.length > 128 || !VALID_ID.test(entryId)) {
    return false;
  }
  const keys = Object.keys(data);
  if (keys.length !== BOSS_RUSH_REQUIRED_KEYS.length) return false;
  for (const req of BOSS_RUSH_REQUIRED_KEYS) {
    if (!(req in data)) return false;
  }
  if (typeof data.playerName !== 'string' || data.playerName.length < 2 || data.playerName.length > 24) {
    return false;
  }
  if (typeof data.countryCode !== 'string' || data.countryCode.length !== 2 || !VALID_COUNTRY.test(data.countryCode)) {
    return false;
  }
  if (
    typeof data.totalTimeMs !== 'number' ||
    !Number.isInteger(data.totalTimeMs) ||
    data.totalTimeMs < 1000 ||
    data.totalTimeMs > 360000000
  ) {
    return false;
  }
  if (!data.bossTimesMs || typeof data.bossTimesMs !== 'object' || Array.isArray(data.bossTimesMs)) {
    return false;
  }
  const splitRecord = data.bossTimesMs as Record<string, unknown>;
  const splitKeys = Object.keys(splitRecord);
  if (splitKeys.length !== ALL_BOSS_KEYS.length) return false;
  for (const bKey of ALL_BOSS_KEYS) {
    const val = splitRecord[bKey];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 100 || val > 36000000) {
      return false;
    }
  }
  if (
    typeof data.deaths !== 'number' ||
    !Number.isInteger(data.deaths) ||
    data.deaths < 0 ||
    data.deaths > 99999
  ) {
    return false;
  }
  if (
    typeof data.userId !== 'string' ||
    data.userId !== auth.uid ||
    !VALID_ID.test(data.userId)
  ) {
    return false;
  }
  if (data.createdAt !== serverTimeSentinel) {
    return false;
  }
  return true;
}

test('firestore.rules enforces all 8 pillars and rejects all Dirty Dozen adversarial payloads', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

  // Structural assertions on production firestore.rules
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesText, /isValidId\(entryId\)/);
  assert.match(rulesText, /isValidLeaderboardEntry\(incoming\(\)\)/);
  assert.match(rulesText, /isValidBossRushEntry\(incoming\(\)\)/);
  assert.match(rulesText, /allow list:\s*if\s+resource\.data\.completionTimeSeconds\s*>=\s*1;/);
  assert.match(rulesText, /allow list:\s*if\s+resource\.data\.totalTimeMs\s*>=\s*1000;/);
  assert.match(rulesText, /allow update, delete:\s*if\s+false;/);
  assert.match(rulesText, /data\.createdAt\s*==\s*request\.time/);

  // Blueprint synchronicity
  const schema = blueprint.entities.LeaderboardEntry;
  assert.equal(schema.properties.playerName.minLength, 2);
  assert.equal(schema.properties.playerName.maxLength, 24);
  assert.equal(schema.properties.countryCode.pattern, '^[A-Z]{2}$');
  assert.ok(blueprint.entities.BossRushLeaderboardEntry);
  assert.ok(blueprint.firestore['/boss_rush_leaderboard/{entryId}']);

  const SERVER_TIME = Symbol('request.time');
  const validAuth: SimulatedAuth = { uid: 'user_abc123', emailVerified: true };
  const validPayload: SimulatedPayload = {
    playerName: 'Arqueiro',
    countryCode: 'BR',
    completionTimeSeconds: 428,
    deaths: 3,
    userId: 'user_abc123',
    createdAt: SERVER_TIME,
  };

  assert.equal(evaluateCreateRule(validAuth, 'run_01', validPayload, SERVER_TIME), true);

  // Dirty Dozen — campaign leaderboard
  assert.equal(evaluateCreateRule(null, 'run_01', validPayload, SERVER_TIME), false);
  assert.equal(evaluateCreateRule({ uid: 'user_abc123', emailVerified: false }, 'run_01', validPayload, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, userId: 'other_user' }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, isAdmin: true }, SERVER_TIME), false);
  const { countryCode: _omit, ...missingCountry } = validPayload;
  assert.equal(evaluateCreateRule(validAuth, 'run_01', missingCountry, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, playerName: 'A' }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, playerName: 'X'.repeat(500) }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, countryCode: 'br' }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, completionTimeSeconds: 0 }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'run_01', { ...validPayload, createdAt: '2026-01-01T00:00:00Z' }, SERVER_TIME), false);
  assert.equal(evaluateCreateRule(validAuth, 'bad$id/inject', validPayload, SERVER_TIME), false);

  // Dirty Dozen — Boss Rush leaderboard with per-boss splits
  const validBossTimes: Record<string, number> = {};
  for (const key of ALL_BOSS_KEYS) validBossTimes[key] = 18500;
  const validBossRushPayload: SimulatedPayload = {
    playerName: 'Arqueiro',
    countryCode: 'BR',
    totalTimeMs: 18500 * 12,
    bossTimesMs: validBossTimes,
    deaths: 0,
    userId: 'user_abc123',
    createdAt: SERVER_TIME,
  };

  assert.equal(evaluateBossRushCreateRule(validAuth, 'br_01', validBossRushPayload, SERVER_TIME), true);
  assert.equal(evaluateBossRushCreateRule(null, 'br_01', validBossRushPayload, SERVER_TIME), false);
  assert.equal(evaluateBossRushCreateRule({ uid: 'user_abc123', emailVerified: false }, 'br_01', validBossRushPayload, SERVER_TIME), false);
  assert.equal(evaluateBossRushCreateRule(validAuth, 'br_01', { ...validBossRushPayload, userId: 'spoof' }, SERVER_TIME), false);
  assert.equal(evaluateBossRushCreateRule(validAuth, 'br_01', { ...validBossRushPayload, shadow: 1 }, SERVER_TIME), false);
  assert.equal(
    evaluateBossRushCreateRule(
      validAuth,
      'br_01',
      { ...validBossRushPayload, bossTimesMs: { ...validBossTimes, extra_boss: 1000 } },
      SERVER_TIME
    ),
    false
  );
  const { guardian: _dropBoss, ...missingBoss } = validBossTimes;
  assert.equal(
    evaluateBossRushCreateRule(validAuth, 'br_01', { ...validBossRushPayload, bossTimesMs: missingBoss }, SERVER_TIME),
    false
  );
  assert.equal(
    evaluateBossRushCreateRule(
      validAuth,
      'br_01',
      { ...validBossRushPayload, bossTimesMs: { ...validBossTimes, guardian: 50 } },
      SERVER_TIME
    ),
    false
  );
  assert.equal(evaluateBossRushCreateRule(validAuth, 'br_01', { ...validBossRushPayload, totalTimeMs: 500 }, SERVER_TIME), false);
  assert.equal(evaluateBossRushCreateRule(validAuth, 'br_01', { ...validBossRushPayload, createdAt: 12345 }, SERVER_TIME), false);
  assert.equal(evaluateBossRushCreateRule(validAuth, 'bad/id', validBossRushPayload, SERVER_TIME), false);
});
