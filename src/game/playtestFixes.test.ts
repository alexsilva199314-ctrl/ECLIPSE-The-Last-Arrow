import assert from 'node:assert/strict';
import test from 'node:test';
import { triggerBossHit } from './bosses';
import {
  ALL_BOSS_IDS,
  BOSS_PROGRESSION_TABLE,
  BOSS_RUSH_ORDER,
} from './progression/ElementalProgressionManager';
import { formatSplitTimeMs } from './ranking/countries';
import { sanitizeBossRushInput, sanitizeRankingInput } from './ranking/RankingService';
import {
  buildHudSnapshot,
  createInitialGameState,
  enterBossRushStage,
  enterBossRushTemple,
  killPlayer,
  resetFullRun,
  returnToTomb,
  startBossRematch,
  startBossRush,
  stepGameState,
} from './simulation';
import { createDefaultNarrativeSave, NarrativeManager } from './narrative/NarrativeManager';
import type { BossId, InputState } from './types';
import { isArrowHitValidForWeakPoint, resolveBossWeakPointWorld } from './weakPoints';
import { ARENAS, BOSS_RUSH_TEMPLE_ALTAR, createWorld } from './world';
import { initializeGuidingLightForState, stepWorldDrainAndGuidingLight } from './worldDrain';

function emptyInput(): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    rollHeld: false,
    rollJustPressed: false,
    shootHeld: false,
    shootJustPressed: false,
    shootJustReleased: false,
    recallHeld: false,
    interactJustPressed: false,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseScreenX: 0,
    mouseScreenY: 0,
    hasMouseMoved: false,
  };
}

test('elapsedRunTime pauses while loreOverlay is active and resumes afterward', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const input = emptyInput();

  // Normal playing ticks advance timer
  for (let i = 0; i < 20; i++) {
    stepGameState(state, world, input, 0.05);
  }
  const beforeLore = state.elapsedRunTime;
  assert.ok(beforeLore > 0.9, 'Timer should advance during normal play');

  // Open lore overlay -> timer must freeze while reading
  state.loreOverlay = {
    loreId: 'sanctuary_altar',
    title: 'Test Lore',
    text: 'Ancient words',
    timer: 3.0,
  };
  for (let i = 0; i < 20; i++) {
    stepGameState(state, world, input, 0.05);
  }
  assert.equal(
    state.elapsedRunTime,
    beforeLore,
    'Timer must not tick while reading a lore inscription'
  );

  // Close lore overlay -> timer resumes
  state.loreOverlay = null;
  for (let i = 0; i < 10; i++) {
    stepGameState(state, world, input, 0.05);
  }
  assert.ok(state.elapsedRunTime > beforeLore + 0.4, 'Timer should resume once lore closes');
});

test('bumping a sealed progression passage triggers sealedPassageHint and respects unlock state', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const input = emptyInput();

  const earthGate = world.passages.earth_1_2;
  // Place player right outside the south face of the sealed earth_1_2 passage
  state.player.x = earthGate.rect.x + earthGate.rect.w / 2;
  state.player.y = earthGate.rect.y + earthGate.rect.h + 10;
  state.zoneBanner = null;

  stepGameState(state, world, input, 0.05);
  assert.ok(state.sealedPassageHint, 'Approaching a sealed passage should show a hint');
  assert.equal(state.sealedPassageHint?.passageId, 'earth_1_2');
  assert.equal(state.sealedPassageHint?.element, 'earth');

  // Once unlocked, hint should no longer trigger
  state.sealedPassageHint = null;
  state.sealedHintCooldown = 0;
  state.unlockedPassages = ['earth_1_2'];
  world.unlockedPassages = ['earth_1_2'];
  stepGameState(state, world, input, 0.05);
  assert.equal(state.sealedPassageHint, null, 'Unlocked passage must not show sealed hint');
});

test('bow full charge triggers bow_full_charge SFX once per draw', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const input = emptyInput();
  input.shootHeld = true;
  input.shootJustPressed = true;

  stepGameState(state, world, input, 0.05);
  input.shootJustPressed = false;
  for (let i = 0; i < 16; i++) {
    stepGameState(state, world, input, 0.05);
  }
  const fullChargeSounds = state.soundQueue.filter((ev) => ev.type === 'bow_full_charge');
  assert.equal(fullChargeSounds.length, 1, 'bow_full_charge should fire exactly once at max charge');
  assert.equal(state.bowFullChargePlayed, true);
});

test('Your Tomb resonance bells chime on arrow impact and again on recall', () => {
  const world = createWorld();
  const tombBells = world.props.filter((p) => p.kind === 'resonance_bell' && p.y < 140 * 16);
  const templeBells = world.props.filter((p) => p.kind === 'resonance_bell' && p.y >= 140 * 16);
  assert.equal(tombBells.length, 2, 'Your Tomb should contain 2 practice resonance bells');
  assert.equal(templeBells.length, 2, 'Boss Rush Preparation Temple should contain 2 practice resonance bells');

  const bell = tombBells[0];
  const state = createInitialGameState(null, true);
  state.player.x = bell.x;
  state.player.y = bell.y + 42;
  const input = emptyInput();
  input.hasMouseMoved = true;
  input.mouseWorldX = bell.x;
  input.mouseWorldY = bell.y - 6;

  // Draw and release arrow straight at the bell
  input.shootHeld = true;
  input.shootJustPressed = true;
  stepGameState(state, world, input, 0.05);
  input.shootJustPressed = false;
  for (let i = 0; i < 4; i++) stepGameState(state, world, input, 0.05);
  input.shootHeld = false;
  input.shootJustReleased = true;
  stepGameState(state, world, input, 0.05);
  input.shootJustReleased = false;

  for (let i = 0; i < 8; i++) {
    stepGameState(state, world, input, 0.03);
  }
  assert.equal(state.arrow.state, 'stuck', 'Arrow should stick on striking the resonance bell');
  assert.ok((state.bellPulses[bell.id] ?? 0) > 0, 'Bell pulse should activate on arrow hit');
  assert.ok(
    state.soundQueue.some((ev) => ev.type === 'bell_ring'),
    'Hitting a resonance bell should enqueue bell_ring SFX'
  );

  // Recall arrow -> bell rings a second time as arrow pulls free
  state.soundQueue.length = 0;
  input.recallHeld = true;
  for (let i = 0; i < 6; i++) {
    stepGameState(state, world, input, 0.03);
  }
  assert.ok(
    state.soundQueue.some((ev) => ev.type === 'bell_ring' && ev.intensity === 1),
    'Recalling arrow through/from bell should enqueue recall bell_ring SFX'
  );
});

test('startBossRematch preserves defeatedBosses, memorials, deaths, and run timer on death or returnToTomb', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.defeatedBosses = ['guardian', 'stag'];
  state.unlockedPassages = ['earth_1_2', 'nature_1_2'];
  state.bosses.guardian.defeated = true;
  state.bosses.stag.defeated = true;
  state.memorials = [
    { bossId: 'guardian', x: ARENAS.guardian.center.x, y: ARENAS.guardian.center.y, emergeProgress: 1 },
    { bossId: 'stag', x: ARENAS.stag.center.x, y: ARENAS.stag.center.y, emergeProgress: 1 },
  ];
  state.elapsedRunTime = 120;
  state.deaths = 0;

  startBossRematch(state, world, 'guardian');
  assert.equal(state.rematchBossId, 'guardian');
  assert.equal(state.activeBossId, 'guardian');
  assert.equal(state.bosses.guardian.active, true);
  assert.equal(state.bosses.guardian.defeated, false);

  // Timer must not increase during optional rematch
  const input = emptyInput();
  for (let i = 0; i < 10; i++) stepGameState(state, world, input, 0.05);
  assert.equal(state.elapsedRunTime, 120, 'Run timer must stay frozen during rematch');

  // Dying in rematch must not ruin a 0-death run record
  killPlayer(state, 'guardian');
  assert.equal(state.deaths, 0, 'Optional rematch death must not increment main run death count');

  // Returning to Tomb restores defeated state and preserves 100% of progress
  returnToTomb(state, world);
  assert.equal(state.rematchBossId, null);
  assert.equal(state.bosses.guardian.defeated, true);
  assert.deepEqual(state.defeatedBosses, ['guardian', 'stag']);
  assert.equal(state.memorials.length, 2);
});

test('recall arrow hit delivers enhanced golden hitstop, flash, and boss_recall_hit SFX', () => {
  const state = createInitialGameState(null, true);
  const boss = state.bosses.guardian;
  boss.active = true;
  boss.state = 'recover';
  boss.weakExposed = true;
  boss.sealsRemaining = 1;

  triggerBossHit(state, boss, boss.x, boss.y, true);

  assert.equal(boss.dying, true, 'Lethal recall hit should trigger boss death');
  assert.ok(state.hitstopTimer >= 0.14, 'Recall hit should apply amplified hitstop');
  assert.ok(state.flashAlpha >= 0.75, 'Recall hit should apply amplified golden flash');
  assert.equal(state.flashColor, '#fff0b3', 'Recall hit flash should be golden');
  assert.ok(
    state.soundQueue.some((ev) => ev.type === 'boss_recall_hit'),
    'Recall hit should enqueue boss_recall_hit harmonic SFX'
  );
});

test('Boss Rush tightens weak-point windows, records per-boss splits, and isolates campaign progress', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.endingCompleted = true;
  state.defeatedBosses = [...ALL_BOSS_IDS];
  for (const id of ALL_BOSS_IDS) {
    state.bosses[id].defeated = true;
  }
  state.elapsedRunTime = 420;
  state.deaths = 0;

  startBossRush(state, world);
  assert.equal(state.bossRush.active, true);
  assert.equal(state.bossRush.bossIndex, 0);
  assert.equal(state.activeBossId, state.bossRush.order[0]);

  const firstId: BossId = state.bossRush.order[0];
  const boss = state.bosses[firstId];
  boss.introTimer = 0;
  boss.state = firstId === 'stag' ? 'stunned' : 'recover';
  boss.stateTimer = 1.0;
  boss.weakExposed = true;

  // Step 0.5s: Boss Rush accelerates weak-point recovery decay by 1.48x (1.0 - 0.5*1.48 = 0.26s left)
  const input = emptyInput();
  for (let i = 0; i < 10; i++) {
    stepGameState(state, world, input, 0.05);
  }
  assert.ok(
    boss.stateTimer < 0.35,
    `Expected Boss Rush weak window to close faster than 1.0x (remaining=${boss.stateTimer.toFixed(3)})`
  );
  assert.equal(state.elapsedRunTime, 420, 'Campaign elapsedRunTime must stay frozen during Boss Rush');
  assert.ok(state.bossRush.stageElapsedSeconds > 0.4, 'Boss Rush stage timer should tick during combat');

  // Defeating the first boss records its per-boss split in ms
  boss.sealsRemaining = 1;
  triggerBossHit(state, boss, boss.x, boss.y, false);
  const split = state.bossRush.bossSplitsMs[firstId];
  assert.ok(typeof split === 'number' && split >= 100, 'Defeating a Boss Rush guardian should record its split ms');

  // Dying in Boss Rush increments bossRush.deaths without touching campaign deaths
  killPlayer(state, firstId);
  assert.equal(state.deaths, 0, 'Boss Rush death must not increment campaign deaths');
  assert.equal(state.bossRush.deaths, 1, 'Boss Rush death must increment bossRush.deaths');

  // Returning to Tomb restores all 12 campaign defeated bosses
  returnToTomb(state, world);
  assert.equal(state.bossRush.active, false);
  assert.equal(state.defeatedBosses.length, 12);
  for (const id of ALL_BOSS_IDS) {
    assert.equal(state.bosses[id].defeated, true, `Campaign defeated flag for ${id} must be preserved`);
  }
});

test('Your Tomb memory_journal opens journal overlay and boss_rush_altar unlocks only after endingCompleted', () => {
  const world = createWorld();
  const journalProp = world.props.find((p) => p.kind === 'memory_journal');
  const rushAltarProp = world.props.find((p) => p.kind === 'boss_rush_altar');
  assert.ok(journalProp, 'Your Tomb should contain memory_journal lectern');
  assert.ok(rushAltarProp, 'Your Tomb should contain boss_rush_altar');

  const state = createInitialGameState(null, true);
  const input = emptyInput();

  // Interact with Memory Journal lectern
  state.player.x = journalProp.x;
  state.player.y = journalProp.y + 8;
  input.interactJustPressed = true;
  stepGameState(state, world, input, 0.05);
  assert.equal(state.journalOverlayOpen, true, 'Interacting with memory_journal should open journalOverlayOpen');
  state.journalOverlayOpen = false;

  // Boss Rush Altar stays inaccessible before endingCompleted
  state.endingCompleted = false;
  state.player.x = rushAltarProp.x;
  state.player.y = rushAltarProp.y + 8;
  input.interactJustPressed = true;
  stepGameState(state, world, input, 0.05);
  assert.equal(
    state.bossRushModalOpen,
    false,
    'boss_rush_altar must remain locked when endingCompleted is false'
  );

  // Unlock after endingCompleted -> altar opens Boss Rush modal
  state.endingCompleted = true;
  input.interactJustPressed = true;
  stepGameState(state, world, input, 0.05);
  assert.equal(
    state.bossRushModalOpen,
    true,
    'boss_rush_altar should open bossRushModalOpen once endingCompleted is true'
  );
});

test('formatSplitTimeMs formats sub-minute, multi-minute, and hour split times accurately', () => {
  assert.equal(formatSplitTimeMs(0), '00:00.0');
  assert.equal(formatSplitTimeMs(8450), '00:08.4');
  assert.equal(formatSplitTimeMs(75320), '01:15.3');
  assert.equal(formatSplitTimeMs(3661900), '01:01:01.9');
});

test('Boss Rush reinforces Tier 1 and agile Tier 2 seals without altering Campaign seals', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  assert.equal(state.bosses.guardian.maxSeals, 1, 'Campaign guardian stays 1 seal');
  assert.equal(state.bosses.oracle.maxSeals, 2, 'Campaign oracle stays 2 seals');

  state.endingCompleted = true;
  startBossRush(state, world);
  assert.equal(state.bosses.stag.maxSeals, 2, 'Boss Rush stage 1 (stag) gains +1 seal (2 seals)');

  const guardianIdx = state.bossRush.order.indexOf('guardian');
  enterBossRushStage(state, world, guardianIdx, false);
  assert.equal(state.bosses.guardian.maxSeals, 2, 'Boss Rush guardian gains +1 seal (2 seals)');

  const oracleIdx = state.bossRush.order.indexOf('oracle');
  enterBossRushStage(state, world, oracleIdx, false);
  assert.equal(state.bosses.oracle.maxSeals, 3, 'Boss Rush oracle gains +1 seal (3 seals)');
});

test('Boss Rush enforces fair hard hazard cap (<= 22) during Saint and Worldroot multi-volleys', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.endingCompleted = true;
  startBossRush(state, world);

  const input = emptyInput();
  for (const bossId of ['saint', 'worldroot'] as const) {
    const idx = state.bossRush.order.indexOf(bossId);
    enterBossRushStage(state, world, idx, false);
    state.bosses[bossId].introTimer = 0;
    state.bosses[bossId].phase = 3;
    let maxSeen = 0;
    for (let i = 0; i < 400; i++) {
      state.player.invulnTimer = 1;
      stepGameState(state, world, input, 0.04);
      if (state.hazards.length > maxSeen) maxSeen = state.hazards.length;
    }
    assert.ok(
      maxSeen <= 22,
      `Expected Boss Rush ${bossId} hazards to stay <= 22 (saw ${maxSeen})`
    );
  }
});

test('Last Furnace accepts south and lateral flank weak-point shots while blocking direct north rear shots', () => {
  const state = createInitialGameState(null, true);
  const furnace = state.bosses.furnace;
  const w = resolveBossWeakPointWorld(furnace);
  assert.equal(isArrowHitValidForWeakPoint(furnace, w.x, w.y + 50, w.x, w.y), true, 'South front hit valid');
  assert.equal(isArrowHitValidForWeakPoint(furnace, w.x + 50, w.y - 10, w.x, w.y), true, 'East lateral flank valid');
  assert.equal(isArrowHitValidForWeakPoint(furnace, w.x - 50, w.y - 10, w.x, w.y), true, 'West lateral flank valid');
  assert.equal(isArrowHitValidForWeakPoint(furnace, w.x, w.y - 50, w.x, w.y), false, 'Direct north rear shot blocked');
});

test('Completing the game disables Continue, unlocks Boss Rush & Encyclopedia permanently, and survives New Game resets', () => {
  const mgr = new NarrativeManager(createDefaultNarrativeSave(), false);
  assert.equal(mgr.hasSaveData(), false);
  assert.equal(mgr.hasPostGameUnlocked(), false);

  mgr.markRunStarted();
  mgr.recordBossMemorial('guardian', { x: 100, y: 100 });
  assert.equal(mgr.hasSaveData(), true);
  assert.equal(mgr.hasPostGameUnlocked(), false);

  // Beat the game -> Continue disabled, post-game unlocked permanently
  mgr.markEndingCompleted();
  assert.equal(mgr.hasCompletedEnding(), true);
  assert.equal(mgr.hasPostGameUnlocked(), true);
  assert.equal(mgr.hasSaveData(), false, 'Continue must be disabled after completing the game');

  // Start a New Game -> Continue re-enables for the new save, post-game stays unlocked!
  mgr.resetRunMemorials();
  assert.equal(mgr.hasCompletedEnding(), false);
  assert.equal(mgr.hasSaveData(), true, 'New Game creates an active campaign save');
  assert.equal(
    mgr.hasPostGameUnlocked(),
    true,
    'Starting a New Game must NOT deactivate Boss Rush or Encyclopedia'
  );
});

test('Boss Rush suppresses Guiding Golden Light and tracks launchedFromMenu cleanly', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.defeatedBosses = [...ALL_BOSS_IDS];
  state.endingCompleted = true;
  initializeGuidingLightForState(state, 1);
  assert.equal(state.guidingLight.active, true, 'Guiding light starts active in completed 12/12 hub');

  startBossRush(state, world, true);
  assert.equal(state.bossRush.active, true);
  assert.equal(state.bossRush.launchedFromMenu, true);
  assert.equal(state.guidingLight.active, false, 'Boss Rush must immediately deactivate guiding light');
  assert.equal(state.guidingLight.alpha, 0);
  assert.equal(state.guidingLight.trail.length, 0);

  // Stepping world drain during Boss Rush must NEVER reactivate guiding light
  stepWorldDrainAndGuidingLight(state, 1.0);
  assert.equal(state.guidingLight.active, false, 'Guiding light must remain off throughout Boss Rush');
  assert.equal(state.guidingLight.alpha, 0);
});

test('Boss Rush Preparation Temple pauses timers, hides guiding light, and opens Boss Rush modal at the Altar', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.defeatedBosses = [...ALL_BOSS_IDS];
  initializeGuidingLightForState(state, 1);

  enterBossRushTemple(state, world, true);
  assert.equal(state.bossRush.inTemple, true);
  assert.equal(state.bossRush.active, false);
  assert.equal(state.guidingLight.active, false);
  assert.equal(state.worldDrainProgress, 0);

  // Walking and waiting inside the Preparation Temple must NEVER advance either timer
  const input = emptyInput();
  for (let i = 0; i < 40; i++) {
    stepGameState(state, world, input, 0.05);
  }
  assert.equal(state.bossRush.elapsedSeconds, 0, 'Boss Rush timer must stay paused in Preparation Temple');
  assert.equal(state.elapsedRunTime, 0, 'Campaign timer must not tick in Preparation Temple');
  assert.equal(state.guidingLight.active, false, 'Guiding light must stay off in Preparation Temple');

  // Walk up to the Trial Altar and press interact -> opens Boss Rush confirmation modal
  state.player.x = BOSS_RUSH_TEMPLE_ALTAR.x;
  state.player.y = BOSS_RUSH_TEMPLE_ALTAR.y + 22;
  const interactInput = emptyInput();
  interactInput.interactJustPressed = true;
  stepGameState(state, world, interactInput, 0.05);
  assert.equal(state.interactBossRush, true, 'Player near Trial Altar should detect boss rush interactable');
  assert.equal(state.bossRushModalOpen, true, 'Interacting with Trial Altar must open Boss Rush modal');
});

test('Boss Rush gauntlet is ordered strictly by escalating difficulty tier (Tier 1 -> Tier 2 -> Tier 3)', () => {
  assert.equal(BOSS_RUSH_ORDER.length, 12);
  assert.equal(new Set(BOSS_RUSH_ORDER).size, 12, 'All 12 unique bosses must appear in BOSS_RUSH_ORDER');

  for (let i = 0; i < 4; i++) {
    assert.equal(BOSS_PROGRESSION_TABLE[BOSS_RUSH_ORDER[i]].tier, 1, `Stage ${i + 1} must be Tier 1`);
  }
  for (let i = 4; i < 8; i++) {
    assert.equal(BOSS_PROGRESSION_TABLE[BOSS_RUSH_ORDER[i]].tier, 2, `Stage ${i + 1} must be Tier 2`);
  }
  for (let i = 8; i < 12; i++) {
    assert.equal(BOSS_PROGRESSION_TABLE[BOSS_RUSH_ORDER[i]].tier, 3, `Stage ${i + 1} must be Tier 3`);
  }

  const world = createWorld();
  const state = createInitialGameState(null, true);
  enterBossRushTemple(state, world, true);
  startBossRush(state, world, true);
  assert.equal(state.bossRush.inTemple, false);
  assert.equal(state.bossRush.active, true);
  assert.equal(state.activeBossId, 'stag', 'Boss Rush Stage 1 must begin with Hollow Stag');
});

test('Boss Rush timer pauses during unskippable boss intro roar and Temple zoneBanner never outputs negative alpha', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  enterBossRushTemple(state, world, true);

  const templeSnap = buildHudSnapshot(
    state,
    { masterMuted: false, musicMuted: false, ambienceMuted: false, musicVolume: 1, sfxVolume: 1, ambienceVolume: 1 },
    false,
    false,
    true
  );
  assert.ok(templeSnap.zoneBanner, 'Temple zone banner should exist upon entry');
  assert.ok(templeSnap.zoneBanner!.alpha >= 0, 'Temple zone banner alpha must never be negative');

  startBossRush(state, world, true);
  const activeId = state.activeBossId!;
  const boss = state.bosses[activeId];
  assert.ok(boss.introTimer > 0, 'Boss Rush stage should begin with boss intro roar');

  // Step through intro frames — timers must remain 0 until introTimer finishes
  const input = emptyInput();
  let steps = 0;
  while (boss.introTimer > 0.05 && steps < 80) {
    stepGameState(state, world, input, 1 / 60);
    steps++;
  }
  assert.equal(state.bossRush.elapsedSeconds, 0, 'Total Boss Rush timer must not tick during boss intro roar');
  assert.equal(state.bossRush.stageElapsedSeconds, 0, 'Stage split timer must not tick during boss intro roar');

  // Step past intro completion — timers must now advance normally
  for (let i = 0; i < 15; i++) {
    stepGameState(state, world, input, 1 / 60);
  }
  assert.ok(state.bossRush.elapsedSeconds > 0, 'Boss Rush timer should tick once boss intro ends');
  assert.ok(state.bossRush.stageElapsedSeconds > 0, 'Stage split timer should tick once boss intro ends');
});

test('Your Tomb boss_rush_altar remains accessible after New Game when postGameUnlocked is true', () => {
  const world = createWorld();
  const rushAltarProp = world.props.find((p) => p.kind === 'boss_rush_altar' && p.biome === 'sanctuary');
  assert.ok(rushAltarProp, 'Your Tomb should contain a sanctuary boss_rush_altar');

  const completed = createInitialGameState(null, true);
  completed.endingCompleted = true;
  completed.postGameUnlocked = true;

  const freshSave = resetFullRun(completed, world);
  assert.equal(freshSave.endingCompleted, false, 'New Game resets endingCompleted for the current run');
  assert.equal(freshSave.postGameUnlocked, true, 'New Game preserves permanent postGameUnlocked flag');

  freshSave.player.x = rushAltarProp!.x;
  freshSave.player.y = rushAltarProp!.y + 18;
  const input = emptyInput();
  input.interactJustPressed = true;
  stepGameState(freshSave, world, input, 0.05);
  assert.equal(freshSave.interactBossRush, true, 'Tomb Boss Rush altar must stay interactive in post-game New Game');
  assert.equal(freshSave.bossRushModalOpen, true, 'Interacting with Tomb Boss Rush altar must open Boss Rush modal');
});

test('Boss Rush Preparation Temple contains a training_dummy that responds to flying and returning recall arrows', () => {
  const world = createWorld();
  const dummy = world.props.find((p) => p.kind === 'training_dummy');
  assert.ok(dummy, 'Boss Rush Temple must include a training_dummy practice target');

  const state = createInitialGameState(null, true);
  enterBossRushTemple(state, world, true);
  assert.equal(state.trainingDummyHits, 0);
  assert.equal(state.trainingDummyHitTimer, 0);

  // Fire arrow directly into the dummy from the left
  state.player.x = dummy!.x - 28;
  state.player.y = dummy!.y;
  state.arrow.state = 'flying';
  state.arrow.x = dummy!.x - 2;
  state.arrow.y = dummy!.y;
  state.arrow.prevX = dummy!.x - 16;
  state.arrow.prevY = dummy!.y;
  state.arrow.vx = 420;
  state.arrow.vy = 0;

  stepGameState(state, world, emptyInput(), 1 / 60);
  assert.equal(state.trainingDummyHits, 1, 'Flying arrow hitting training_dummy must register a hit');
  assert.ok(state.trainingDummyHitTimer > 0, 'Flying arrow hit must trigger dummy hit feedback timer');
  assert.equal(state.arrow.state, 'stuck', 'Arrow should stick into the practice target');

  // Now simulate a returning recall arrow sweeping through the dummy from the right
  state.trainingDummyHitTimer = 0;
  state.player.x = dummy!.x - 40;
  state.player.y = dummy!.y;
  state.arrow.state = 'returning';
  state.arrow.x = dummy!.x + 4;
  state.arrow.y = dummy!.y;
  state.arrow.prevX = dummy!.x + 20;
  state.arrow.prevY = dummy!.y;
  state.arrow.vx = -420;
  state.arrow.vy = 0;

  const recallInput = emptyInput();
  recallInput.recallHeld = true;
  stepGameState(state, world, recallInput, 1 / 60);
  assert.equal(state.trainingDummyHits, 2, 'Returning recall arrow must also trigger training_dummy hit feedback');
  assert.ok(state.trainingDummyHitTimer > 0, 'Recall hit must refresh trainingDummyHitTimer');
});

test('Boss Rush split delta compares against Personal Best and protects records when Immortal Mode is used', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  startBossRush(state, world, true);

  const stage1Id = BOSS_RUSH_ORDER[0];
  const boss1 = state.bosses[stage1Id];
  boss1.introTimer = 0;
  boss1.sealsRemaining = 1;
  state.bossRush.stageElapsedSeconds = 12.5;
  state.bossFightShotsFired = 1;

  // First defeat with no prior PB -> isBest: true, deltaMs: null
  triggerBossHit(state, boss1, boss1.x, boss1.y, false);
  assert.ok(state.bossRush.lastSplitDelta, 'Defeating a Boss Rush guardian must populate lastSplitDelta');
  assert.equal(state.bossRush.lastSplitDelta!.bossId, stage1Id);
  assert.equal(state.bossRush.lastSplitDelta!.isBest, true);
  assert.equal(state.bossRush.lastSplitDelta!.deltaMs, null);
  assert.equal(state.bossRush.bestSplitsMs[stage1Id], 12500);

  // Beat PB on a fresh run -> negative deltaMs & updated PB
  const fasterState = createInitialGameState(null, true);
  fasterState.bossRush.bestSplitsMs = { [stage1Id]: 12500 };
  startBossRush(fasterState, world, true);
  const fasterBoss = fasterState.bosses[stage1Id];
  fasterBoss.introTimer = 0;
  fasterBoss.sealsRemaining = 1;
  fasterState.bossRush.stageElapsedSeconds = 10.0;
  triggerBossHit(fasterState, fasterBoss, fasterBoss.x, fasterBoss.y, false);
  assert.equal(fasterState.bossRush.lastSplitDelta!.deltaMs, -2500);
  assert.equal(fasterState.bossRush.lastSplitDelta!.isBest, true);
  assert.equal(fasterState.bossRush.bestSplitsMs[stage1Id], 10000);

  // Immortal Mode active during Boss Rush -> sets bossRush.immortalUsed and does NOT overwrite PB
  const immortalState = createInitialGameState(null, true);
  immortalState.bossRush.bestSplitsMs = { [stage1Id]: 12500 };
  immortalState.immortalMode = true;
  startBossRush(immortalState, world, true);
  assert.equal(immortalState.bossRush.immortalUsed, true, 'Starting Boss Rush with Immortal Mode active must mark bossRush.immortalUsed');
  const immortalBoss = immortalState.bosses[stage1Id];
  immortalBoss.introTimer = 0;
  immortalBoss.sealsRemaining = 1;
  immortalState.bossRush.stageElapsedSeconds = 4.0;
  triggerBossHit(immortalState, immortalBoss, immortalBoss.x, immortalBoss.y, false);
  assert.equal(immortalState.bossRush.bestSplitsMs[stage1Id], 12500, 'Immortal Mode run must never overwrite Personal Best split');
  assert.equal(immortalState.bossRush.lastSplitDelta!.isBest, false);
});

test('Immortal Mode taint persists in NarrativeManager and resets cleanly on New Game', () => {
  const manager = new NarrativeManager(createDefaultNarrativeSave());
  assert.equal(manager.getSnapshot().immortalUsedInRun, false);

  manager.markImmortalUsedInRun();
  assert.equal(manager.getSnapshot().immortalUsedInRun, true);

  manager.resetRunMemorials();
  assert.equal(manager.getSnapshot().immortalUsedInRun, false, 'New Game resetRunMemorials must clear immortalUsedInRun');
});

test('Mastery Seals unlock on valid feats, block during Immortal Mode, and persist across New Game', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const firstBossId = 'stag';
  state.activeBossId = firstBossId;
  const boss = state.bosses[firstBossId];
  boss.active = true;
  boss.introTimer = 0;
  boss.sealsRemaining = 1;
  state.bossFightShotsFired = 1;

  // Defeating a boss with a returning recall arrow on 1/1 shot unlocks both recall_master and sharpshooter
  triggerBossHit(state, boss, boss.x, boss.y, true);
  assert.ok(state.unlockedAchievements.includes('recall_master'), 'Recall kill must unlock recall_master seal');
  assert.ok(state.unlockedAchievements.includes('sharpshooter'), '100% accuracy kill must unlock sharpshooter seal');
  assert.ok(state.achievementToast, 'Unlocking a Mastery Seal must queue achievementToast');

  // Mastery Seals survive New Game
  const fresh = resetFullRun(state, world);
  assert.ok(fresh.unlockedAchievements.includes('recall_master'), 'Mastery Seals must persist across New Game');
  assert.ok(fresh.unlockedAchievements.includes('sharpshooter'), 'Mastery Seals must persist across New Game');

  // Immortal Mode blocks Mastery Seal unlocks
  const tainted = createInitialGameState(null, true);
  tainted.immortalMode = true;
  tainted.activeBossId = firstBossId;
  const taintedBoss = tainted.bosses[firstBossId];
  taintedBoss.active = true;
  taintedBoss.introTimer = 0;
  taintedBoss.sealsRemaining = 1;
  tainted.bossFightShotsFired = 1;
  triggerBossHit(tainted, taintedBoss, taintedBoss.x, taintedBoss.y, true);
  assert.equal(tainted.unlockedAchievements.length, 0, 'Immortal Mode must block competitive Mastery Seal unlocks');
});

test('Anonymous ranking sanitization enforces strict schema without userId', () => {
  const camp = sanitizeRankingInput({
    playerName: '  Shadow   Archer  ',
    countryCode: 'br',
    completionTimeSeconds: 342.4,
    deaths: 0,
  });
  assert.equal(camp.ok, true);
  if (camp.ok) {
    assert.deepEqual(Object.keys(camp.data).sort(), [
      'completionTimeSeconds',
      'countryCode',
      'deaths',
      'playerName',
    ]);
    assert.equal(camp.data.playerName, 'Shadow Archer');
    assert.equal(camp.data.countryCode, 'BR');
    assert.equal(camp.data.completionTimeSeconds, 342);
    assert.equal(camp.data.deaths, 0);
  }

  const badName = sanitizeRankingInput({
    playerName: 'A',
    countryCode: 'BR',
    completionTimeSeconds: 100,
    deaths: 0,
  });
  assert.equal(badName.ok, false);

  const bossTimesMs: Partial<Record<BossId, number>> = {};
  for (const id of ALL_BOSS_IDS) {
    bossTimesMs[id] = 15000;
  }
  const rush = sanitizeBossRushInput({
    playerName: 'Eclipse',
    countryCode: 'jp',
    bossTimesMs,
    totalTimeMs: 180000,
    deaths: 1,
  });
  assert.equal(rush.ok, true);
  if (rush.ok) {
    assert.deepEqual(Object.keys(rush.data).sort(), [
      'bossTimesMs',
      'countryCode',
      'deaths',
      'playerName',
      'totalTimeMs',
    ]);
    assert.equal(rush.data.countryCode, 'JP');
    assert.equal(rush.data.totalTimeMs, 180000);
  }
});



