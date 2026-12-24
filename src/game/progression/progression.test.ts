import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_BOSS_IDS,
  computeElementalProgress,
  computeUnlockedPassages,
  ELEMENT_ORDER,
  ELEMENTAL_PATHS,
  ElementalProgressionManager,
  getBossAccessStatus,
} from './ElementalProgressionManager';
import { BossUnlockManager } from './BossUnlockManager';
import { BossDifficultyManager } from './BossDifficultyManager';
import { CentralHubManager } from './CentralHubManager';
import { ElementalWorldManager } from './ElementalWorldManager';
import { PASSAGES } from '../world';
import { parseNarrativeSave } from '../narrative/NarrativeManager';
import { CinematicCameraController, evaluateCinematicCamera } from '../ending/CinematicCameraController';
import {
  ENDING_COMPLETE_TIME,
  evaluateEndingSequence,
  FinalEndingSequence,
} from '../ending/FinalEndingSequence';

test('ElementalProgressionManager supports 4 completely independent elemental paths', () => {
  const mgr = new ElementalProgressionManager();
  assert.equal(mgr.getUnlockedBosses().length, 4);
  assert.deepEqual(mgr.getUnlockedBosses().sort(), ['colossus', 'guardian', 'king', 'stag']);

  // Completing Fire path completely does not block or require Earth/Nature/Water
  const r1 = mgr.recordVictory('colossus', { x: 10, y: 20 });
  assert.deepEqual(r1.newlyUnlockedPassages, ['fire_1_2']);
  assert.equal(r1.elementCompleted, false);
  assert.equal(getBossAccessStatus('oracle', mgr.getDefeatedBosses()), 'unlocked');
  assert.equal(getBossAccessStatus('furnace', mgr.getDefeatedBosses()), 'locked');

  const r2 = mgr.recordVictory('oracle', { x: 30, y: 40 });
  assert.deepEqual(r2.newlyUnlockedPassages, ['fire_2_3']);
  assert.equal(getBossAccessStatus('furnace', mgr.getDefeatedBosses()), 'unlocked');

  const r3 = mgr.recordVictory('furnace', { x: 50, y: 60 });
  assert.equal(r3.elementCompleted, true);
  assert.equal(r3.allDefeated, false);
  assert.deepEqual(mgr.getCompletedElements(), ['fire']);

  // Defeat remaining 9 guardians in any order -> unlocks throne_gate on 12th
  const remaining = ALL_BOSS_IDS.filter((id) => !mgr.getDefeatedBosses().includes(id));
  assert.equal(remaining.length, 9);
  for (let i = 0; i < remaining.length; i++) {
    const res = mgr.recordVictory(remaining[i], { x: i * 10, y: i * 10 });
    if (i < remaining.length - 1) {
      assert.equal(res.allDefeated, false);
      assert.equal(res.newlyUnlockedPassages.includes('throne_gate'), false);
    } else {
      assert.equal(res.allDefeated, true);
      assert.ok(res.newlyUnlockedPassages.includes('throne_gate'));
    }
  }
});

test('BossUnlockManager computes passage unlocks and animates opening passages smoothly', () => {
  const newly = BossUnlockManager.getPassagesUnlockedByBoss('guardian', []);
  assert.deepEqual(newly, ['earth_1_2']);

  assert.equal(BossUnlockManager.isPassageUnlocked(PASSAGES.earth_1_2, []), false);
  assert.equal(BossUnlockManager.isPassageUnlocked(PASSAGES.earth_1_2, ['earth_1_2']), true);
  assert.equal(BossUnlockManager.isBossAccessible('matriarch', []), false);
  assert.equal(BossUnlockManager.isBossAccessible('matriarch', ['guardian']), true);

  const anim = BossUnlockManager.createUnlockAnimation(PASSAGES.earth_1_2);
  const anims = [anim];
  BossUnlockManager.stepUnlockAnimations(anims, 1.0);
  assert.ok(anims[0].progress > 0.35);
  BossUnlockManager.stepUnlockAnimations(anims, 3.0);
  assert.equal(anims.length, 0);
});

test('BossDifficultyManager escalates Tier 1 -> 2 -> 3 while enforcing fair telegraph minimums', () => {
  const t1 = BossDifficultyManager.getProfile('guardian');
  const t2 = BossDifficultyManager.getProfile('matriarch');
  const t3 = BossDifficultyManager.getProfile('worldroot');

  assert.ok(t1.maxSeals < t2.maxSeals && t2.maxSeals < t3.maxSeals);
  assert.ok(t1.projectileSpeedMult < t2.projectileSpeedMult && t2.projectileSpeedMult < t3.projectileSpeedMult);
  assert.ok(t1.windupScale > t2.windupScale && t2.windupScale > t3.windupScale);
  assert.equal(t3.hasArenaTransform, true);
  assert.ok(BossDifficultyManager.clampFairTelegraph(0.1) >= 0.42, 'Fair telegraph floor must never drop below 0.42s');
});

test('CentralHubManager lights elemental monuments 0..3 and extinguishes all 4 into silence upon 12/12', () => {
  const initial = CentralHubManager.evaluate([]);
  assert.equal(initial.totalDefeated, 0);
  assert.equal(initial.thronePassageOpen, false);
  assert.equal(initial.worldSilent, false);
  for (const el of ELEMENT_ORDER) {
    assert.equal(initial.monuments[el].litTiers, 0);
    assert.equal(initial.monuments[el].extinguished, false);
  }

  const partial = CentralHubManager.evaluate(['guardian', 'matriarch', 'stag']);
  assert.equal(partial.monuments.earth.litTiers, 2);
  assert.equal(partial.monuments.nature.litTiers, 1);
  assert.equal(partial.monuments.water.litTiers, 0);
  assert.equal(partial.monuments.fire.litTiers, 0);
  assert.equal(partial.thronePassageOpen, false);

  const complete = CentralHubManager.evaluate(ALL_BOSS_IDS);
  assert.equal(complete.totalDefeated, 12);
  assert.equal(complete.thronePassageOpen, true);
  assert.equal(complete.worldSilent, true);
  for (const el of ELEMENT_ORDER) {
    assert.equal(complete.monuments[el].litTiers, 3);
    assert.equal(complete.monuments[el].extinguished, true);
  }

  assert.equal(ElementalWorldManager.getElementForBiome('temple'), 'earth');
  assert.equal(ElementalWorldManager.getElementForBiome('forest'), 'nature');
  assert.equal(ElementalWorldManager.getElementForBiome('cavern'), 'water');
  assert.equal(ElementalWorldManager.getElementForBiome('ashen'), 'fire');
  assert.equal(ElementalWorldManager.getElementForBiome('throne'), null);
});

test('NarrativeManager gracefully migrates v1 4-boss save to v2 12-boss save with passages computed', () => {
  const v1Raw = JSON.stringify({
    introSeen: true,
    discoveredLore: ['sanctuary_altar', 'guardian_quote'],
    defeatedBosses: ['guardian', 'king'],
    memorialPositions: {
      guardian: { x: 1920, y: 1040 },
      king: { x: 2560, y: 1680 },
    },
    watchersSeen: ['w1'],
  });
  const migrated = parseNarrativeSave(v1Raw);
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.defeatedBosses, ['guardian', 'king']);
  assert.deepEqual(migrated.unlockedPassages.sort(), ['earth_1_2', 'water_1_2']);
  assert.equal(migrated.endingCompleted, false);
});

test('CinematicCameraController and FinalEndingSequence progress smoothly from seated throne to full revelation', () => {
  const cam = new CinematicCameraController();
  const p0 = cam.getPose();
  assert.equal(p0.zoom, 1.0);
  assert.equal(p0.worldReveal, 0);

  const pMid = evaluateCinematicCamera(15);
  assert.ok(pMid.zoom < 0.7 && pMid.zoom > 0.2);
  assert.ok(pMid.worldReveal > 0.3 && pMid.worldReveal < 1);

  const pEnd = evaluateCinematicCamera(35);
  assert.ok(pEnd.zoom <= 0.2);
  assert.equal(pEnd.worldReveal, 1);

  const seq = new FinalEndingSequence();
  assert.equal(seq.getSnapshot().phase, 'sitting');
  assert.equal(evaluateEndingSequence(12).activeLineIndex, 0);
  assert.equal(evaluateEndingSequence(28).activeLineIndex, 3);
  assert.equal(evaluateEndingSequence(33).phase, 'title_card');
  assert.equal(evaluateEndingSequence(35).phase, 'final_line');

  let completedFired = false;
  const endSnap = seq.advance(ENDING_COMPLETE_TIME + 1, () => {
    completedFired = true;
  });
  assert.equal(endSnap.phase, 'complete');
  assert.equal(endSnap.actionsVisible, true);
  assert.equal(completedFired, true);
});

test('computeElementalProgress and computeUnlockedPassages stay consistent across all 4 paths', () => {
  const progress = computeElementalProgress(ELEMENTAL_PATHS.nature);
  assert.equal(progress.nature.completed, true);
  assert.equal(progress.nature.defeatedCount, 3);
  assert.equal(progress.earth.defeatedCount, 0);
  assert.deepEqual(computeUnlockedPassages(ELEMENTAL_PATHS.nature).sort(), ['nature_1_2', 'nature_2_3']);
});
