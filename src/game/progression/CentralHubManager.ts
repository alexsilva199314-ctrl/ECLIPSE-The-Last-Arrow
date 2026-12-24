import type { BossId, ElementId } from '../types';
import {
  ALL_BOSS_IDS,
  computeElementalProgress,
  ELEMENT_ORDER,
} from './ElementalProgressionManager';

export interface ElementMonumentState {
  element: ElementId;
  litTiers: number; // 0..3
  completed: boolean;
  extinguished: boolean; // True once all 12 guardians have fallen (world goes silent & drained)
  glowIntensity: number; // 0..1
}

export interface CentralHubState {
  monuments: Record<ElementId, ElementMonumentState>;
  totalDefeated: number;
  totalGuardians: number;
  allDefeated: boolean;
  thronePassageOpen: boolean;
  worldSilent: boolean;
  ambientLightFactor: number; // Drops noticeably in the drained post-12 hub
}

/**
 * Computes the evolving visual and atmospheric state of the Central Sanctuary Hub
 * and its four Elemental Monuments as the player defeats the 12 guardians.
 */
export class CentralHubManager {
  public static evaluate(defeatedBosses: BossId[]): CentralHubState {
    const progress = computeElementalProgress(defeatedBosses);
    const totalDefeated = defeatedBosses.length;
    const totalGuardians = ALL_BOSS_IDS.length;
    const allDefeated = totalDefeated >= totalGuardians;

    const monuments = {} as Record<ElementId, ElementMonumentState>;
    for (const el of ELEMENT_ORDER) {
      const p = progress[el];
      const litTiers = p.defeatedCount;
      monuments[el] = {
        element: el,
        litTiers,
        completed: p.completed,
        extinguished: allDefeated,
        glowIntensity: allDefeated ? 0 : litTiers / 3,
      };
    }

    return {
      monuments,
      totalDefeated,
      totalGuardians,
      allDefeated,
      thronePassageOpen: allDefeated,
      worldSilent: allDefeated,
      ambientLightFactor: allDefeated ? 0.35 : 1.0 - (totalDefeated / totalGuardians) * 0.25,
    };
  }
}
