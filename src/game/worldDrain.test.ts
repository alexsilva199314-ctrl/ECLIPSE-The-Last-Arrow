import assert from 'node:assert/strict';
import test from 'node:test';
import { triggerBossHit } from './bosses';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import { createInitialGameState, returnToTomb, stepGameState } from './simulation';
import type { InputState } from './types';
import { ARENAS, createWorld, PLAYER_SPAWN, THRONE_POS } from './world';
import {
  buildRouteToThroneFrom,
  computeThroneColorImmunity,
  computeWorldDesaturationAt,
  getWorldDrainFilterParams,
  stepWorldDrainAndGuidingLight,
  THRONE_COLOR_SANCTUM_RECT,
  WORLD_COLOR_DRAIN_DURATION,
} from './worldDrain';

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

test('World color drain progresses smoothly over 38s while Ancient Throne Room stays 100% vibrant', () => {
  const state = createInitialGameState(null, true);
  assert.equal(state.worldDrainProgress, 0);

  // Before 12/12 bosses are defeated, drain stays 0 and guiding light stays inactive
  state.defeatedBosses = ['guardian', 'stag', 'king', 'colossus'];
  stepWorldDrainAndGuidingLight(state, 5);
  assert.equal(state.worldDrainProgress, 0);
  assert.equal(state.guidingLight.active, false);

  // Defeat all 12 guardians
  state.defeatedBosses = [...ALL_BOSS_IDS];
  state.player.x = ARENAS.furnace.center.x;
  state.player.y = ARENAS.furnace.center.y;

  // After half duration (~19s), progress is ~0.5 and guiding light is active
  for (let i = 0; i < 190; i++) {
    stepWorldDrainAndGuidingLight(state, 0.1);
  }
  assert.ok(state.worldDrainProgress > 0.45 && state.worldDrainProgress < 0.55);
  assert.equal(state.guidingLight.active, true);
  assert.ok(state.guidingLight.alpha > 0.5);

  // After full duration (38s+), progress saturates cleanly at 1.0
  for (let i = 0; i < 250; i++) {
    stepWorldDrainAndGuidingLight(state, 0.1);
  }
  assert.equal(state.worldDrainProgress, 1);
  assert.equal(WORLD_COLOR_DRAIN_DURATION, 38);

  const fullDrain = getWorldDrainFilterParams(1);
  assert.ok(fullDrain.saturate < 0.15, 'Fully drained world should be near grayscale');

  // Inside Ancient Throne Room -> 100% color immunity (0 desaturation)
  const throneImmunity = computeThroneColorImmunity(THRONE_POS.x, THRONE_POS.y);
  assert.equal(throneImmunity, 1);
  assert.equal(computeWorldDesaturationAt(THRONE_POS.x, THRONE_POS.y, 12, 1), 0);

  // Outside Throne Room (Your Tomb) -> 0% immunity (~94% desaturation)
  assert.equal(computeThroneColorImmunity(PLAYER_SPAWN.x, PLAYER_SPAWN.y), 0);
  assert.ok(computeWorldDesaturationAt(PLAYER_SPAWN.x, PLAYER_SPAWN.y, 12, 1) >= 0.9);

  // Feathered threshold along southern ascent stairs -> intermediate immunity
  const stairY = THRONE_COLOR_SANCTUM_RECT.y + THRONE_COLOR_SANCTUM_RECT.h + 36;
  const edgeImmunity = computeThroneColorImmunity(THRONE_POS.x, stairY);
  assert.ok(edgeImmunity > 0.1 && edgeImmunity < 0.9, 'Stairs should smoothly feather between grey and gold');
});

test('Guiding Golden Light routes through walkable corridors from all four realms and fades inside the Throne Room', () => {
  const realms: Array<{ name: string; x: number; y: number }> = [
    { name: 'Your Tomb', x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y },
    { name: 'Earth T3', x: ARENAS.worldroot.center.x, y: ARENAS.worldroot.center.y },
    { name: 'Nature T3', x: ARENAS.saint.center.x, y: ARENAS.saint.center.y },
    { name: 'Water T3', x: ARENAS.tide.center.x, y: ARENAS.tide.center.y },
    { name: 'Fire T3', x: ARENAS.furnace.center.x, y: ARENAS.furnace.center.y },
  ];

  for (const r of realms) {
    const route = buildRouteToThroneFrom(r.x, r.y);
    assert.ok(route.length >= 2, `Route from ${r.name} should have waypoints`);
    const last = route[route.length - 1];
    assert.equal(last.x, THRONE_POS.x);
    assert.ok(last.y <= THRONE_POS.y + 40);
  }

  // Test fading inside Throne Room and re-forming when player wanders far away
  const state = createInitialGameState(null, true);
  state.defeatedBosses = [...ALL_BOSS_IDS];
  state.player.x = PLAYER_SPAWN.x;
  state.player.y = PLAYER_SPAWN.y;
  for (let i = 0; i < 40; i++) stepWorldDrainAndGuidingLight(state, 0.05);
  assert.ok(state.guidingLight.alpha > 0.5);

  // Move player far off-path into deep south arena -> light reforms nearby
  state.player.x = ARENAS.furnace.center.x;
  state.player.y = ARENAS.furnace.center.y;
  for (let i = 0; i < 60; i++) stepWorldDrainAndGuidingLight(state, 0.05);
  const dAfterReform = Math.hypot(
    state.guidingLight.x - state.player.x,
    state.guidingLight.y - state.player.y
  );
  assert.ok(dAfterReform < 220, 'Guiding light should reform near player when they wander far away');

  // Enter Ancient Throne Room -> guiding light fades gently out
  state.player.x = THRONE_POS.x;
  state.player.y = THRONE_POS.y + 20;
  for (let i = 0; i < 60; i++) stepWorldDrainAndGuidingLight(state, 0.05);
  assert.ok(state.guidingLight.alpha < 0.08, 'Guiding light should fade out inside the Ancient Throne Room');
});

test('Return to Your Tomb works after dying on any of the 12 bosses and preserves 100% of progression', () => {
  const world = createWorld();
  for (const bossId of ALL_BOSS_IDS) {
    const state = createInitialGameState(null, true);
    state.defeatedBosses = bossId === 'guardian' ? ['stag'] : ['guardian'];
    state.unlockedPassages = bossId === 'guardian' ? ['nature_1_2'] : ['earth_1_2'];
    state.memorials = [{ bossId: state.defeatedBosses[0], x: 500, y: 500, emergeProgress: 1 }];
    state.discoveredLoreIds = ['sanctuary_altar', 'tomb_statue'];
    state.deaths = 4;
    state.elapsedRunTime = 123.5;

    // Simulate active boss fight & player death
    const boss = state.bosses[bossId];
    state.activeBossId = bossId;
    boss.active = true;
    boss.introTimer = 0;
    boss.sealsRemaining = Math.max(1, boss.maxSeals - 1);
    state.player.alive = false;
    state.screenState = 'gameover';
    state.hazards.push({
      id: 1,
      kind: 'rock',
      x: boss.x,
      y: boss.y,
      vx: 10,
      vy: 10,
      radius: 8,
      maxRadius: 8,
      innerRadius: 0,
      angle: 0,
      arcSpread: 0,
      telegraphTimer: 0,
      telegraphDuration: 0,
      activeTimer: 0,
      activeDuration: 2,
      phase: 'active',
      color: '#fff',
      seed: 1,
    });

    returnToTomb(state, world);

    assert.equal(state.screenState, 'playing');
    assert.equal(state.player.alive, true);
    assert.equal(state.player.x, PLAYER_SPAWN.x);
    assert.equal(state.player.y, PLAYER_SPAWN.y);
    assert.equal(state.activeBossId, null);
    assert.equal(state.bosses[bossId].active, false);
    assert.equal(
      state.bosses[bossId].sealsRemaining,
      state.bosses[bossId].maxSeals,
      `${bossId} should reset cleanly when returning to tomb`
    );
    assert.equal(state.hazards.length, 0);
    assert.equal(state.currentBiome, 'sanctuary');
    // Progression strictly preserved
    assert.equal(state.defeatedBosses.length, 1);
    assert.equal(state.unlockedPassages.length, 1);
    assert.equal(state.memorials.length, 1);
    assert.deepEqual(state.discoveredLoreIds, ['sanctuary_altar', 'tomb_statue']);
    assert.equal(state.deaths, 4);
    assert.equal(state.elapsedRunTime, 123.5);
  }
});

test('Reworked Tier-3 bosses use combo-gated openings, signature elemental hazards, and stay fair', () => {
  const world = createWorld();
  const tier3Ids = ['worldroot', 'saint', 'tide', 'furnace'] as const;

  for (const id of tier3Ids) {
    const state = createInitialGameState(null, true);
    const boss = state.bosses[id];
    const arena = ARENAS[id];
    state.activeBossId = id;
    boss.active = true;
    boss.introTimer = 0;
    boss.state = 'idle';
    boss.cooldownTimer = 0.05;
    state.player.x = arena.center.x;
    state.player.y = arena.center.y + 82;
    state.player.invulnTimer = 60; // Keep player alive while observing full boss cycle

    let sawExposed = false;
    let sawCurve = false;
    let sawFlood = false;
    let sawSweep = false;
    let sawBomb = false;
    let sawChainedCombo = false;

    for (let f = 0; f < 60 * 18; f++) {
      stepGameState(state, world, emptyInput(), 1 / 60);
      if (boss.weakExposed) sawExposed = true;
      if ((boss.comboStep ?? 0) >= 1) sawChainedCombo = true;
      for (const h of state.hazards) {
        if (h.curveRate) sawCurve = true;
        if (h.kind === 'flood_surge') sawFlood = true;
        if (h.sweepRate) sawSweep = true;
        if (h.kind === 'delayed_bomb') sawBomb = true;
      }
    }

    assert.equal(sawExposed, true, `${id} must expose its weak point reliably during combat`);
    assert.equal(sawChainedCombo, true, `${id} must chain combo attacks before recovery`);
    if (id === 'saint') assert.equal(sawCurve, true, 'Saint should fire curving organic spore projectiles');
    if (id === 'tide') {
      assert.equal(sawFlood, true, 'Nameless Tide should trigger Arena Flood Surge with safe island');
      assert.equal(sawCurve, true, 'Nameless Tide should summon curving tidal currents');
    }
    if (id === 'furnace') {
      assert.equal(sawSweep, true, 'Last Furnace should fire sweeping heat beams');
      assert.equal(sawBomb, true, 'Last Furnace should drop delayed volcanic bombs');
    }
  }
});

test('Defeating the 12th guardian suppresses celebratory banners and quietly starts the world color drain', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  // Pre-defeat 11 bosses, leaving Furnace as the 12th
  state.defeatedBosses = ALL_BOSS_IDS.filter((id) => id !== 'furnace');
  const furnace = state.bosses.furnace;
  state.activeBossId = 'furnace';
  furnace.active = true;
  furnace.introTimer = 0;
  furnace.sealsRemaining = 1;
  state.player.x = ARENAS.furnace.center.x;
  state.player.y = ARENAS.furnace.center.y + 80;
  state.player.invulnTimer = 20;

  const hitResult = triggerBossHit(state, furnace, furnace.x, furnace.y);
  assert.equal(hitResult, 'killed');

  // Step through death animation (~2.2s)
  for (let i = 0; i < 150; i++) {
    stepGameState(state, world, emptyInput(), 1 / 60);
  }

  assert.equal(state.defeatedBosses.length, 12);
  assert.equal(state.bossBannerVictory, null, '12th boss defeat must NOT display victory banner');
  assert.equal(state.passageBanner, null, '12th boss defeat must NOT display celebratory passage banner');
  assert.ok(state.unlockedPassages.includes('throne_gate'), 'Throne gate must still unlock quietly');
  assert.ok(state.worldDrainProgress > 0, 'World color drain must begin automatically after 12th guardian falls');
  assert.equal(state.guidingLight.active, true, 'Guiding Golden Light must awaken after 12th guardian falls');
});
