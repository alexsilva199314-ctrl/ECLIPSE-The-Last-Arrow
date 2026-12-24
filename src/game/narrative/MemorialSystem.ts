import type { BossId, Vec2 } from '../types';
import { BOSS_LORE_SYSTEM } from './BossLoreSystem';

export interface MemorialMonument {
  bossId: BossId;
  x: number;
  y: number;
  emergeProgress: number; // 0..1 smooth emergence after boss dissolves
  kind: (typeof BOSS_LORE_SYSTEM)[BossId]['monumentKind'];
  createdAt: number;
}

/**
 * Pure manager tracking all 12 permanent boss memorial altars/monuments spawned
 * after each guardian falls. Coordinates persist across retries and sessions.
 */
export class MemorialSystem {
  private memorials = new Map<BossId, MemorialMonument>();

  public hydrate(saved: Partial<Record<BossId, Vec2>>): void {
    this.memorials.clear();
    for (const [id, pos] of Object.entries(saved) as Array<[BossId, Vec2 | undefined]>) {
      if (!pos || !(id in BOSS_LORE_SYSTEM)) continue;
      this.memorials.set(id, {
        bossId: id,
        x: pos.x,
        y: pos.y,
        emergeProgress: 1,
        kind: BOSS_LORE_SYSTEM[id].monumentKind,
        createdAt: 0,
      });
    }
  }

  public spawnMemorial(bossId: BossId, x: number, y: number, currentTime: number, instant = false): MemorialMonument {
    const existing = this.memorials.get(bossId);
    if (existing) {
      return existing;
    }
    const monument: MemorialMonument = {
      bossId,
      x,
      y,
      emergeProgress: instant ? 1 : 0,
      kind: BOSS_LORE_SYSTEM[bossId].monumentKind,
      createdAt: currentTime,
    };
    this.memorials.set(bossId, monument);
    return monument;
  }

  public step(dt: number): void {
    for (const m of this.memorials.values()) {
      if (m.emergeProgress < 1) {
        m.emergeProgress = Math.min(1, m.emergeProgress + dt * 0.42);
      }
    }
  }

  public getAll(): MemorialMonument[] {
    return Array.from(this.memorials.values());
  }

  public getByBoss(bossId: BossId): MemorialMonument | undefined {
    return this.memorials.get(bossId);
  }

  public findNearestInteractable(px: number, py: number, maxDist = 42): MemorialMonument | null {
    let best: MemorialMonument | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const m of this.memorials.values()) {
      if (m.emergeProgress < 0.7) continue;
      const dx = px - m.x;
      const dy = py - m.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = m;
      }
    }
    return best;
  }

  public serialize(): Partial<Record<BossId, Vec2>> {
    const out: Partial<Record<BossId, Vec2>> = {};
    for (const [id, m] of this.memorials.entries()) {
      out[id] = { x: Math.round(m.x), y: Math.round(m.y) };
    }
    return out;
  }

  public clear(): void {
    this.memorials.clear();
  }
}

export const BossMemorialManager = MemorialSystem;
