import assert from 'node:assert/strict';
import test from 'node:test';
import { triggerBossHit } from './bosses';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import { formatSplitTimeMs } from './ranking/countries';
import {
  createInitialGameState,
  killPlayer,
  returnToTomb,
  startBossRematch,
  startBossRush,
  stepGameState,
} from './simulation';
import type { BossId, InputState } from './types';
import { ARENAS, createWorld } from './world';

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
  const bells = world.props.filter((p) => p.kind === 'resonance_bell');
  assert.equal(bells.length, 2, 'Your Tomb should contain 2 practice resonance bells');

  const bell = bells[0];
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
  boss.state = 'recover';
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
