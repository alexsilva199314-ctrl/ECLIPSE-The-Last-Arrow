import type { BossId, ElementId } from '../types';
import { ALL_BOSS_IDS } from '../progression/ElementalProgressionManager';

export type MemorialMonumentKind =
  | 'crystal_altar'
  | 'buried_crown_plinth'
  | 'worldroot_shrine'
  | 'root_monument'
  | 'floral_choir_stone'
  | 'seed_tree_shrine'
  | 'sunken_crown_altar'
  | 'glass_prism_reliquary'
  | 'abyssal_tide_bowl'
  | 'sword_gravestone'
  | 'floating_mask_censer'
  | 'extinguished_forge_altar';

export interface BossLoreMeta {
  id: BossId;
  element: ElementId;
  accentColor: string;
  secondaryColor: string;
  monumentKind: MemorialMonumentKind;
  emblemType: BossId;
}

export const BOSS_LORE_SYSTEM: Record<BossId, BossLoreMeta> = {
  // Earth
  guardian: { id: 'guardian', element: 'earth', accentColor: '#e6c373', secondaryColor: '#62e0f5', monumentKind: 'crystal_altar', emblemType: 'guardian' },
  matriarch: { id: 'matriarch', element: 'earth', accentColor: '#d9a452', secondaryColor: '#fff0c4', monumentKind: 'buried_crown_plinth', emblemType: 'matriarch' },
  worldroot: { id: 'worldroot', element: 'earth', accentColor: '#f0ca68', secondaryColor: '#c29b5b', monumentKind: 'worldroot_shrine', emblemType: 'worldroot' },
  // Nature
  stag: { id: 'stag', element: 'nature', accentColor: '#76e6c1', secondaryColor: '#d7ffe8', monumentKind: 'root_monument', emblemType: 'stag' },
  choir: { id: 'choir', element: 'nature', accentColor: '#e86f88', secondaryColor: '#76d994', monumentKind: 'floral_choir_stone', emblemType: 'choir' },
  saint: { id: 'saint', element: 'nature', accentColor: '#a4f09a', secondaryColor: '#ecffef', monumentKind: 'seed_tree_shrine', emblemType: 'saint' },
  // Water
  king: { id: 'king', element: 'water', accentColor: '#6bc5e8', secondaryColor: '#c9a962', monumentKind: 'sunken_crown_altar', emblemType: 'king' },
  leviathan: { id: 'leviathan', element: 'water', accentColor: '#9aeaff', secondaryColor: '#ffe49e', monumentKind: 'glass_prism_reliquary', emblemType: 'leviathan' },
  tide: { id: 'tide', element: 'water', accentColor: '#7ac7f0', secondaryColor: '#f7d87c', monumentKind: 'abyssal_tide_bowl', emblemType: 'tide' },
  // Fire
  colossus: { id: 'colossus', element: 'fire', accentColor: '#ff9e44', secondaryColor: '#ff5d3a', monumentKind: 'sword_gravestone', emblemType: 'colossus' },
  oracle: { id: 'oracle', element: 'fire', accentColor: '#ffb056', secondaryColor: '#ffe8a8', monumentKind: 'floating_mask_censer', emblemType: 'oracle' },
  furnace: { id: 'furnace', element: 'fire', accentColor: '#ff6c30', secondaryColor: '#ffe48f', monumentKind: 'extinguished_forge_altar', emblemType: 'furnace' },
};

export const BossLoreDatabase = BOSS_LORE_SYSTEM;
export const BOSS_ORDER: BossId[] = [...ALL_BOSS_IDS];
