import type {
  BossId,
  BossTier,
  ElementId,
  ElementalPathProgress,
  PassageId,
  Vec2,
} from '../types';

export interface BossProgressionMeta {
  id: BossId;
  element: ElementId;
  tier: BossTier;
  prerequisite: BossId | null;
  unlocksPassage: PassageId | null;
}

export const ELEMENT_ORDER: ElementId[] = ['earth', 'nature', 'water', 'fire'];

export const ELEMENTAL_PATHS: Record<ElementId, [BossId, BossId, BossId]> = {
  earth: ['guardian', 'matriarch', 'worldroot'],
  nature: ['stag', 'choir', 'saint'],
  water: ['king', 'leviathan', 'tide'],
  fire: ['colossus', 'oracle', 'furnace'],
};

export const ALL_BOSS_IDS: BossId[] = [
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
];

/**
 * Boss Rush gauntlet ordered smoothly by escalating difficulty:
 * Tier 1 (warm-up -> slam test) -> Tier 2 (mid-gauntlet) -> Tier 3 (grand finale calamities).
 */
export const BOSS_RUSH_ORDER: BossId[] = [
  'stag',
  'king',
  'colossus',
  'guardian',
  'choir',
  'oracle',
  'matriarch',
  'leviathan',
  'saint',
  'worldroot',
  'tide',
  'furnace',
];

export const BOSS_PROGRESSION_TABLE: Record<BossId, BossProgressionMeta> = {
  // Earth
  guardian: { id: 'guardian', element: 'earth', tier: 1, prerequisite: null, unlocksPassage: 'earth_1_2' },
  matriarch: { id: 'matriarch', element: 'earth', tier: 2, prerequisite: 'guardian', unlocksPassage: 'earth_2_3' },
  worldroot: { id: 'worldroot', element: 'earth', tier: 3, prerequisite: 'matriarch', unlocksPassage: null },
  // Nature
  stag: { id: 'stag', element: 'nature', tier: 1, prerequisite: null, unlocksPassage: 'nature_1_2' },
  choir: { id: 'choir', element: 'nature', tier: 2, prerequisite: 'stag', unlocksPassage: 'nature_2_3' },
  saint: { id: 'saint', element: 'nature', tier: 3, prerequisite: 'choir', unlocksPassage: null },
  // Water
  king: { id: 'king', element: 'water', tier: 1, prerequisite: null, unlocksPassage: 'water_1_2' },
  leviathan: { id: 'leviathan', element: 'water', tier: 2, prerequisite: 'king', unlocksPassage: 'water_2_3' },
  tide: { id: 'tide', element: 'water', tier: 3, prerequisite: 'leviathan', unlocksPassage: null },
  // Fire
  colossus: { id: 'colossus', element: 'fire', tier: 1, prerequisite: null, unlocksPassage: 'fire_1_2' },
  oracle: { id: 'oracle', element: 'fire', tier: 2, prerequisite: 'colossus', unlocksPassage: 'fire_2_3' },
  furnace: { id: 'furnace', element: 'fire', tier: 3, prerequisite: 'oracle', unlocksPassage: null },
};

export type BossAccessStatus = 'defeated' | 'unlocked' | 'locked';

export interface ProgressionSnapshot {
  version: 2;
  defeatedBosses: BossId[];
  unlockedPassages: PassageId[];
  memorialPositions: Partial<Record<BossId, Vec2>>;
  endingCompleted: boolean;
}

export function isBossId(value: string): value is BossId {
  return value in BOSS_PROGRESSION_TABLE;
}

export function computeUnlockedPassages(defeatedBosses: BossId[]): PassageId[] {
  const defeated = new Set(defeatedBosses);
  const passages: PassageId[] = [];
  for (const id of ALL_BOSS_IDS) {
    const meta = BOSS_PROGRESSION_TABLE[id];
    if (meta.unlocksPassage && defeated.has(id)) {
      passages.push(meta.unlocksPassage);
    }
  }
  if (ALL_BOSS_IDS.every((id) => defeated.has(id))) {
    passages.push('throne_gate');
  }
  return passages;
}

export function getBossAccessStatus(bossId: BossId, defeatedBosses: BossId[]): BossAccessStatus {
  if (defeatedBosses.includes(bossId)) return 'defeated';
  const prereq = BOSS_PROGRESSION_TABLE[bossId].prerequisite;
  if (!prereq || defeatedBosses.includes(prereq)) return 'unlocked';
  return 'locked';
}

export function computeElementalProgress(
  defeatedBosses: BossId[]
): Record<ElementId, ElementalPathProgress> {
  const defeatedSet = new Set(defeatedBosses);
  const result = {} as Record<ElementId, ElementalPathProgress>;
  for (const element of ELEMENT_ORDER) {
    const bosses = [...ELEMENTAL_PATHS[element]];
    const defeatedCount = bosses.filter((b) => defeatedSet.has(b)).length;
    result[element] = {
      element,
      defeatedCount,
      totalCount: bosses.length,
      completed: defeatedCount >= bosses.length,
      bosses,
    };
  }
  return result;
}

/**
 * Tracks independent elemental progression across all 4 elements and 12 guardians,
 * including backward-compatible migration from legacy 4-boss saves.
 */
export class ElementalProgressionManager {
  private defeated: Set<BossId>;
  private memorials: Partial<Record<BossId, Vec2>>;
  private endingCompleted: boolean;

  constructor(initial?: Partial<ProgressionSnapshot>) {
    this.defeated = new Set((initial?.defeatedBosses ?? []).filter(isBossId));
    this.memorials = { ...(initial?.memorialPositions ?? {}) };
    this.endingCompleted = Boolean(initial?.endingCompleted);
  }

  public recordVictory(bossId: BossId, memorialPos: Vec2): {
    newlyUnlockedPassages: PassageId[];
    elementCompleted: boolean;
    allDefeated: boolean;
  } {
    const before = new Set(this.getUnlockedPassages());
    this.defeated.add(bossId);
    this.memorials[bossId] = { x: Math.round(memorialPos.x), y: Math.round(memorialPos.y) };
    const after = this.getUnlockedPassages();
    const newlyUnlockedPassages = after.filter((p) => !before.has(p));
    const element = BOSS_PROGRESSION_TABLE[bossId].element;
    const elementCompleted = ELEMENTAL_PATHS[element].every((id) => this.defeated.has(id));
    return {
      newlyUnlockedPassages,
      elementCompleted,
      allDefeated: this.isAllGuardiansDefeated(),
    };
  }

  public getDefeatedBosses(): BossId[] {
    return ALL_BOSS_IDS.filter((id) => this.defeated.has(id));
  }

  public getUnlockedBosses(): BossId[] {
    const defeatedList = this.getDefeatedBosses();
    return ALL_BOSS_IDS.filter((id) => getBossAccessStatus(id, defeatedList) === 'unlocked');
  }

  public getLockedBosses(): BossId[] {
    const defeatedList = this.getDefeatedBosses();
    return ALL_BOSS_IDS.filter((id) => getBossAccessStatus(id, defeatedList) === 'locked');
  }

  public getUnlockedPassages(): PassageId[] {
    return computeUnlockedPassages(this.getDefeatedBosses());
  }

  public getElementalProgress(): Record<ElementId, ElementalPathProgress> {
    return computeElementalProgress(this.getDefeatedBosses());
  }

  public getCompletedElements(): ElementId[] {
    const progress = this.getElementalProgress();
    return ELEMENT_ORDER.filter((e) => progress[e].completed);
  }

  public isAllGuardiansDefeated(): boolean {
    return this.defeated.size >= ALL_BOSS_IDS.length;
  }

  public markEndingCompleted(): void {
    this.endingCompleted = true;
  }

  public hasCompletedEnding(): boolean {
    return this.endingCompleted;
  }

  public getMemorialPositions(): Partial<Record<BossId, Vec2>> {
    return { ...this.memorials };
  }

  public serialize(): ProgressionSnapshot {
    return {
      version: 2,
      defeatedBosses: this.getDefeatedBosses(),
      unlockedPassages: this.getUnlockedPassages(),
      memorialPositions: this.getMemorialPositions(),
      endingCompleted: this.endingCompleted,
    };
  }

  public reset(): void {
    this.defeated.clear();
    this.memorials = {};
    this.endingCompleted = false;
  }
}
