import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { ALL_BOSS_IDS } from '../progression/ElementalProgressionManager';
import type { BossId } from '../types';

// Blueprint-synchronized validation constants (matches firebase-blueprint.json & firestore.rules verbatim)
export const PLAYER_NAME_MIN_LENGTH = 2;
export const PLAYER_NAME_MAX_LENGTH = 24;
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;
export const ENTRY_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MIN_COMPLETION_SECONDS = 1;
export const MAX_COMPLETION_SECONDS = 360000;
export const MIN_BOSS_SPLIT_MS = 100;
export const MAX_BOSS_SPLIT_MS = 36000000;
export const MIN_BOSS_RUSH_TOTAL_MS = 1000;
export const MAX_BOSS_RUSH_TOTAL_MS = 360000000;
export const MAX_DEATHS_COUNT = 99999;

export interface RankingEntry {
  id: string;
  playerName: string;
  countryCode: string;
  completionTimeSeconds: number;
  deaths: number;
  createdAtMs: number;
}

export interface RankingSubmissionInput {
  playerName: string;
  countryCode: string;
  completionTimeSeconds: number;
  deaths: number;
}

export interface SanitizedRankingPayload {
  playerName: string;
  countryCode: string;
  completionTimeSeconds: number;
  deaths: number;
}

export type BossSplitMap = Record<BossId, number>;

export interface BossRushRankingEntry {
  id: string;
  playerName: string;
  countryCode: string;
  totalTimeMs: number;
  bossTimesMs: BossSplitMap;
  deaths: number;
  createdAtMs: number;
}

export interface BossRushSubmissionInput {
  playerName: string;
  countryCode: string;
  bossTimesMs: Partial<Record<BossId, number>>;
  totalTimeMs: number;
  deaths: number;
}

export interface SanitizedBossRushPayload {
  playerName: string;
  countryCode: string;
  totalTimeMs: number;
  bossTimesMs: BossSplitMap;
  deaths: number;
}

export function sanitizeRankingInput(
  input: RankingSubmissionInput
): { ok: true; data: SanitizedRankingPayload } | { ok: false; reason: 'invalid_name' | 'invalid_country' } {
  const cleanName = input.playerName.replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX_LENGTH);
  if (cleanName.length < PLAYER_NAME_MIN_LENGTH || cleanName.length > PLAYER_NAME_MAX_LENGTH) {
    return { ok: false, reason: 'invalid_name' };
  }

  const cleanCountry = input.countryCode.trim().toUpperCase();
  if (!COUNTRY_CODE_PATTERN.test(cleanCountry)) {
    return { ok: false, reason: 'invalid_country' };
  }

  const cleanTime = Math.max(
    MIN_COMPLETION_SECONDS,
    Math.min(MAX_COMPLETION_SECONDS, Math.round(Number.isFinite(input.completionTimeSeconds) ? input.completionTimeSeconds : 1))
  );
  const cleanDeaths = Math.max(
    0,
    Math.min(MAX_DEATHS_COUNT, Math.floor(Number.isFinite(input.deaths) ? input.deaths : 0))
  );

  return {
    ok: true,
    data: {
      playerName: cleanName,
      countryCode: cleanCountry,
      completionTimeSeconds: cleanTime,
      deaths: cleanDeaths,
    },
  };
}

export function sanitizeBossRushInput(
  input: BossRushSubmissionInput
): { ok: true; data: SanitizedBossRushPayload } | { ok: false; reason: 'invalid_name' | 'invalid_country' } {
  const cleanName = input.playerName.replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX_LENGTH);
  if (cleanName.length < PLAYER_NAME_MIN_LENGTH || cleanName.length > PLAYER_NAME_MAX_LENGTH) {
    return { ok: false, reason: 'invalid_name' };
  }

  const cleanCountry = input.countryCode.trim().toUpperCase();
  if (!COUNTRY_CODE_PATTERN.test(cleanCountry)) {
    return { ok: false, reason: 'invalid_country' };
  }

  const cleanSplits = {} as BossSplitMap;
  let splitSum = 0;
  for (const id of ALL_BOSS_IDS) {
    const raw = input.bossTimesMs[id];
    const clamped = Math.max(
      MIN_BOSS_SPLIT_MS,
      Math.min(MAX_BOSS_SPLIT_MS, Math.round(typeof raw === 'number' && Number.isFinite(raw) ? raw : MIN_BOSS_SPLIT_MS))
    );
    cleanSplits[id] = clamped;
    splitSum += clamped;
  }

  const rawTotal = Number.isFinite(input.totalTimeMs) && input.totalTimeMs > 0 ? Math.round(input.totalTimeMs) : splitSum;
  const cleanTotal = Math.max(
    MIN_BOSS_RUSH_TOTAL_MS,
    Math.min(MAX_BOSS_RUSH_TOTAL_MS, Math.max(splitSum, rawTotal))
  );
  const cleanDeaths = Math.max(
    0,
    Math.min(MAX_DEATHS_COUNT, Math.floor(Number.isFinite(input.deaths) ? input.deaths : 0))
  );

  return {
    ok: true,
    data: {
      playerName: cleanName,
      countryCode: cleanCountry,
      totalTimeMs: cleanTotal,
      bossTimesMs: cleanSplits,
      deaths: cleanDeaths,
    },
  };
}

export function generateLeaderboardEntryId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `run_${ts}_${rand}`;
}

export function generateBossRushEntryId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `br_${ts}_${rand}`;
}

function parseCampaignDocs(
  snap: Awaited<ReturnType<typeof getDocs>>
): RankingEntry[] {
  const entries: RankingEntry[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    if (
      typeof d.playerName === 'string' &&
      typeof d.countryCode === 'string' &&
      typeof d.completionTimeSeconds === 'number'
    ) {
      const createdTs = d.createdAt as Timestamp | undefined;
      entries.push({
        id: docSnap.id,
        playerName: d.playerName,
        countryCode: d.countryCode,
        completionTimeSeconds: d.completionTimeSeconds,
        deaths: typeof d.deaths === 'number' ? d.deaths : 0,
        createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : 0,
      });
    }
  });
  entries.sort((a, b) => {
    if (a.completionTimeSeconds !== b.completionTimeSeconds) {
      return a.completionTimeSeconds - b.completionTimeSeconds;
    }
    if (a.deaths !== b.deaths) return a.deaths - b.deaths;
    return a.createdAtMs - b.createdAtMs;
  });
  return entries;
}

export async function fetchTopRankings(maxResults = 100): Promise<RankingEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('completionTimeSeconds', '>=', MIN_COMPLETION_SECONDS),
      orderBy('completionTimeSeconds', 'asc'),
      limit(Math.max(1, Math.min(100, maxResults)))
    );
    const snap = await getDocs(q);
    return parseCampaignDocs(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Dedicated Firestore query for Deathless (0 deaths) campaign records so deathless
 * runs remain visible even when the top 100 overall leaderboard fills up with faster runs.
 * Falls back cleanly to filtering top overall entries if a composite index is still building.
 */
export async function fetchTopDeathlessRankings(maxResults = 100): Promise<RankingEntry[]> {
  const path = 'leaderboard';
  const clampedLimit = Math.max(1, Math.min(100, maxResults));
  try {
    const q = query(
      collection(db, path),
      where('deaths', '==', 0),
      where('completionTimeSeconds', '>=', MIN_COMPLETION_SECONDS),
      orderBy('completionTimeSeconds', 'asc'),
      limit(clampedLimit)
    );
    const snap = await getDocs(q);
    return parseCampaignDocs(snap);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    // Graceful fallback when the (deaths, completionTimeSeconds) composite index isn't built yet
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      const fallback = await fetchTopRankings(clampedLimit);
      return fallback.filter((entry) => entry.deaths === 0);
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTopBossRushRankings(maxResults = 100): Promise<BossRushRankingEntry[]> {
  const path = 'boss_rush_leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('totalTimeMs', '>=', MIN_BOSS_RUSH_TOTAL_MS),
      orderBy('totalTimeMs', 'asc'),
      limit(Math.max(1, Math.min(100, maxResults)))
    );
    const snap = await getDocs(q);
    const entries: BossRushRankingEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.playerName === 'string' &&
        typeof d.countryCode === 'string' &&
        typeof d.totalTimeMs === 'number' &&
        d.bossTimesMs &&
        typeof d.bossTimesMs === 'object'
      ) {
        const rawSplits = d.bossTimesMs as Record<string, unknown>;
        const bossTimesMs = {} as BossSplitMap;
        let allValid = true;
        for (const id of ALL_BOSS_IDS) {
          const val = rawSplits[id];
          if (typeof val !== 'number' || !Number.isFinite(val)) {
            allValid = false;
            break;
          }
          bossTimesMs[id] = val;
        }
        if (!allValid) return;
        const createdTs = d.createdAt as Timestamp | undefined;
        entries.push({
          id: docSnap.id,
          playerName: d.playerName,
          countryCode: d.countryCode,
          totalTimeMs: d.totalTimeMs,
          bossTimesMs,
          deaths: typeof d.deaths === 'number' ? d.deaths : 0,
          createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : 0,
        });
      }
    });
    entries.sort((a, b) => {
      if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
      if (a.deaths !== b.deaths) return a.deaths - b.deaths;
      return a.createdAtMs - b.createdAtMs;
    });
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Anonymous campaign ranking submission — no Google login or user ID stored;
 * records only public playerName, countryCode, completionTimeSeconds, deaths, and server createdAt.
 */
export async function submitRankingEntry(input: RankingSubmissionInput): Promise<RankingEntry> {
  const sanitized = sanitizeRankingInput(input);
  if (!sanitized.ok) {
    throw new Error(sanitized.reason);
  }

  const entryId = generateLeaderboardEntryId();
  const path = `leaderboard/${entryId}`;

  try {
    await setDoc(doc(db, 'leaderboard', entryId), {
      playerName: sanitized.data.playerName,
      countryCode: sanitized.data.countryCode,
      completionTimeSeconds: sanitized.data.completionTimeSeconds,
      deaths: sanitized.data.deaths,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: entryId,
    playerName: sanitized.data.playerName,
    countryCode: sanitized.data.countryCode,
    completionTimeSeconds: sanitized.data.completionTimeSeconds,
    deaths: sanitized.data.deaths,
    createdAtMs: Date.now(),
  };
}

/**
 * Anonymous Boss Rush ranking submission — no Google login or user ID stored;
 * records only public playerName, countryCode, totalTimeMs, bossTimesMs, deaths, and server createdAt.
 */
export async function submitBossRushRankingEntry(
  input: BossRushSubmissionInput
): Promise<BossRushRankingEntry> {
  const sanitized = sanitizeBossRushInput(input);
  if (!sanitized.ok) {
    throw new Error(sanitized.reason);
  }

  const entryId = generateBossRushEntryId();
  const path = `boss_rush_leaderboard/${entryId}`;

  try {
    await setDoc(doc(db, 'boss_rush_leaderboard', entryId), {
      playerName: sanitized.data.playerName,
      countryCode: sanitized.data.countryCode,
      totalTimeMs: sanitized.data.totalTimeMs,
      bossTimesMs: sanitized.data.bossTimesMs,
      deaths: sanitized.data.deaths,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: entryId,
    playerName: sanitized.data.playerName,
    countryCode: sanitized.data.countryCode,
    totalTimeMs: sanitized.data.totalTimeMs,
    bossTimesMs: sanitized.data.bossTimesMs,
    deaths: sanitized.data.deaths,
    createdAtMs: Date.now(),
  };
}
