import type { BossId, ElementId, PassageDef, PassageId, PassageUnlockAnim } from '../types';
import { ALL_BOSS_IDS, BOSS_PROGRESSION_TABLE } from './ElementalProgressionManager';

/**
 * Evaluates sealed vs unlocked elemental passages and coordinates smooth stone-mechanism
 * opening animations when guardians fall.
 */
export class BossUnlockManager {
  public static getPassagesUnlockedByBoss(
    bossId: BossId,
    defeatedBosses: BossId[]
  ): PassageId[] {
    const unlocked: PassageId[] = [];
    const meta = BOSS_PROGRESSION_TABLE[bossId];
    if (meta.unlocksPassage) {
      unlocked.push(meta.unlocksPassage);
    }
    const set = new Set(defeatedBosses);
    set.add(bossId);
    if (ALL_BOSS_IDS.every((id) => set.has(id))) {
      unlocked.push('throne_gate');
    }
    return unlocked;
  }

  public static isPassageUnlocked(
    passage: PassageDef,
    unlockedPassages: PassageId[]
  ): boolean {
    return unlockedPassages.includes(passage.id);
  }

  public static isBossAccessible(bossId: BossId, defeatedBosses: BossId[]): boolean {
    const prereq = BOSS_PROGRESSION_TABLE[bossId].prerequisite;
    return !prereq || defeatedBosses.includes(prereq);
  }

  public static createUnlockAnimation(passage: PassageDef): PassageUnlockAnim {
    return {
      id: passage.id,
      progress: 0,
      element: passage.element,
      x: passage.rect.x + passage.rect.w / 2,
      y: passage.rect.y + passage.rect.h / 2,
    };
  }

  public static stepUnlockAnimations(anims: PassageUnlockAnim[], dt: number): void {
    for (let i = anims.length - 1; i >= 0; i--) {
      anims[i].progress += dt * 0.42;
      if (anims[i].progress >= 1) {
        anims.splice(i, 1);
      }
    }
  }

  public static getElementColor(element: ElementId | 'eclipse'): string {
    switch (element) {
      case 'earth':
        return '#e6c373';
      case 'nature':
        return '#76e6c1';
      case 'water':
        return '#6bc5e8';
      case 'fire':
        return '#ff8a42';
      case 'eclipse':
        return '#f2e4bd';
    }
  }
}
