import type { BossId, BossTier } from '../types';
import { BOSS_PROGRESSION_TABLE } from './ElementalProgressionManager';

export interface BossDifficultyProfile {
  tier: BossTier;
  maxSeals: number;
  windupScale: number; // Multiplier on telegraph windup (always >= 0.65 so attacks stay fair & readable)
  cooldownScale: number; // Multiplier on pause between attacks
  recoveryWindow: number; // Seconds the weak point remains exposed after a heavy pattern
  projectileSpeedMult: number;
  hazardCountBonus: number;
  hasArenaTransform: boolean;
  phases: number;
}

const TIER_PROFILES: Record<BossTier, BossDifficultyProfile> = {
  1: {
    tier: 1,
    maxSeals: 1,
    windupScale: 1.0,
    cooldownScale: 1.0,
    recoveryWindow: 2.35,
    projectileSpeedMult: 1.0,
    hazardCountBonus: 0,
    hasArenaTransform: false,
    phases: 1,
  },
  2: {
    tier: 2,
    maxSeals: 2,
    windupScale: 0.86,
    cooldownScale: 0.82,
    recoveryWindow: 1.95,
    projectileSpeedMult: 1.14,
    hazardCountBonus: 2,
    hasArenaTransform: false,
    phases: 2,
  },
  3: {
    tier: 3,
    maxSeals: 3,
    windupScale: 0.72,
    cooldownScale: 0.62,
    recoveryWindow: 1.28,
    projectileSpeedMult: 1.3,
    hazardCountBonus: 4,
    hasArenaTransform: true,
    phases: 3,
  },
};

/**
 * Structured difficulty manager for all 12 guardians across Tiers 1, 2, and 3.
 * Preserves readable telegraphs and fair dodge timings while escalating mechanics.
 */
export class BossDifficultyManager {
  public static getProfile(bossId: BossId): BossDifficultyProfile {
    const meta = BOSS_PROGRESSION_TABLE[bossId];
    const base = { ...TIER_PROFILES[meta.tier] };
    // Preserve The Ashen Colossus's signature 2-seal Phase 2 encounter from original game
    if (bossId === 'colossus') {
      base.maxSeals = 2;
      base.phases = 2;
    }
    return base;
  }

  public static getPhaseTempoMultiplier(bossId: BossId, phase: number): number {
    const profile = this.getProfile(bossId);
    if (phase <= 1) return 1.0;
    if (phase === 2) return profile.tier === 3 ? 1.18 : 1.22;
    return 1.34; // Phase 3 climax (demanding yet fairly telegraphed)
  }

  public static clampFairTelegraph(seconds: number): number {
    return Math.max(0.42, seconds);
  }
}
