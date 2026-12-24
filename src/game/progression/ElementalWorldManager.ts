import type { BiomeId, BossId, ElementId } from '../types';
import { ALL_BOSS_IDS, ELEMENTAL_PATHS } from './ElementalProgressionManager';

export interface ElementRegionInfo {
  element: ElementId;
  biome: BiomeId;
  direction: 'north' | 'west' | 'east' | 'south';
  primaryColor: string;
  secondaryColor: string;
  bosses: [BossId, BossId, BossId];
}

export const ELEMENTAL_REGIONS: Record<ElementId, ElementRegionInfo> = {
  earth: {
    element: 'earth',
    biome: 'temple',
    direction: 'north',
    primaryColor: '#e6c373',
    secondaryColor: '#62e0f5',
    bosses: ELEMENTAL_PATHS.earth,
  },
  nature: {
    element: 'nature',
    biome: 'forest',
    direction: 'west',
    primaryColor: '#76e6c1',
    secondaryColor: '#b5f7dc',
    bosses: ELEMENTAL_PATHS.nature,
  },
  water: {
    element: 'water',
    biome: 'cavern',
    direction: 'east',
    primaryColor: '#6bc5e8',
    secondaryColor: '#b3eaff',
    bosses: ELEMENTAL_PATHS.water,
  },
  fire: {
    element: 'fire',
    biome: 'ashen',
    direction: 'south',
    primaryColor: '#ff8a42',
    secondaryColor: '#ffe08a',
    bosses: ELEMENTAL_PATHS.fire,
  },
};

/**
 * Coordinates elemental world mood, biome-to-element lookup, and the eerie post-12
 * drained atmosphere once the final guardian falls.
 */
export class ElementalWorldManager {
  public static getElementForBiome(biome: BiomeId): ElementId | null {
    switch (biome) {
      case 'temple':
        return 'earth';
      case 'forest':
        return 'nature';
      case 'cavern':
        return 'water';
      case 'ashen':
        return 'fire';
      default:
        return null;
    }
  }

  public static isWorldDrained(defeatedBosses: BossId[]): boolean {
    return defeatedBosses.length >= ALL_BOSS_IDS.length;
  }

  public static getDesaturationFactor(defeatedBosses: BossId[]): number {
    if (this.isWorldDrained(defeatedBosses)) return 0.72;
    return Math.min(0.45, (defeatedBosses.length / ALL_BOSS_IDS.length) * 0.42);
  }
}
