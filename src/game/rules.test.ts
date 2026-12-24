import assert from 'node:assert/strict';
import test from 'node:test';
import { getBossWeakPointWorld, triggerBossHit } from './bosses';
import { segmentCircleIntersect } from './math';
import {
  ALL_BOSS_IDS,
  computeUnlockedPassages,
} from './progression/ElementalProgressionManager';
import {
  createInitialGameState,
  killPlayer,
  resetForRetry,
  stepGameState,
} from './simulation';
import type { BossId, InputState } from './types';
import {
  ARENAS,
  createWorld,
  isWorldPointBlocked,
  PLAYER_SPAWN,
  THRONE_POS,
  TILE_SIZE,
  WORLD_COLS,
  WORLD_ROWS,
  type WorldData,
} from './world';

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
    mouseWorldX: PLAYER_SPAWN.x,
    mouseWorldY: PLAYER_SPAWN.y - 60,
    mouseScreenX: 0,
    mouseScreenY: 0,
    hasMouseMoved: true,
  };
}

function bfsReachableTiles(world: WorldData, startX: number, startY: number): Set<string> {
  const startTx = Math.floor(startX / TILE_SIZE);
  const startTy = Math.floor(startY / TILE_SIZE);
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startTx, startTy]];
  visited.add(`${startTx},${startTy}`);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let head = 0;
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= WORLD_COLS || ny >= WORLD_ROWS) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const wx = nx * TILE_SIZE + TILE_SIZE * 0.5;
      const wy = ny * TILE_SIZE + TILE_SIZE * 0.5;
      if (!isWorldPointBlocked(world, wx, wy, 4)) {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }
  return visited;
}

function isRectReachable(
  visited: Set<string>,
  rect: { x: number; y: number; w: number; h: number }
): boolean {
  const minTx = Math.floor(rect.x / TILE_SIZE);
  const maxTx = Math.floor((rect.x + rect.w) / TILE_SIZE);
  const minTy = Math.floor(rect.y / TILE_SIZE);
  const maxTy = Math.floor((rect.y + rect.h) / TILE_SIZE);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (visited.has(`${tx},${ty}`)) return true;
    }
  }
  return false;
}

test('Tier 1 arenas are reachable initially, sealed passages gate Tier 2/3 & Throne, and all 12 + Throne connect when unlocked', () => {
  const world = createWorld();
  assert.equal(
    isWorldPointBlocked(world, PLAYER_SPAWN.x, PLAYER_SPAWN.y, 4),
    false,
    'spawn point must be walkable'
  );

  // Initially, only Tier 1 bosses are reachable; Tier 2/3 & Throne are sealed
  const initialVisited = bfsReachableTiles(world, PLAYER_SPAWN.x, PLAYER_SPAWN.y);
  const tier1: BossId[] = ['guardian', 'stag', 'king', 'colossus'];
  for (const id of tier1) {
    assert.equal(
      isRectReachable(initialVisited, ARENAS[id].entryTrigger),
      true,
      `Tier 1 arena ${id} must be reachable from sanctuary spawn`
    );
  }
  const gated: BossId[] = ['matriarch', 'worldroot', 'choir', 'saint', 'leviathan', 'tide', 'oracle', 'furnace'];
  for (const id of gated) {
    assert.equal(
      isRectReachable(initialVisited, ARENAS[id].entryTrigger),
      false,
      `Tier 2/3 arena ${id} must be sealed behind a locked elemental passage initially`
    );
  }
  assert.equal(
    initialVisited.has(`${Math.floor(THRONE_POS.x / TILE_SIZE)},${Math.floor((THRONE_POS.y + 32) / TILE_SIZE)}`),
    false,
    'Ancient Throne must be sealed until all 12 guardians fall'
  );

  // After unlocking all passages, every single one of the 12 arenas AND the Ancient Throne must be reachable
  world.unlockedPassages = computeUnlockedPassages(ALL_BOSS_IDS);
  const unlockedVisited = bfsReachableTiles(world, PLAYER_SPAWN.x, PLAYER_SPAWN.y);
  for (const id of ALL_BOSS_IDS) {
    assert.equal(
      isRectReachable(unlockedVisited, ARENAS[id].entryTrigger),
      true,
      `Arena ${id} must be reachable once passages unlock`
    );
  }
  assert.equal(
    unlockedVisited.has(`${Math.floor(THRONE_POS.x / TILE_SIZE)},${Math.floor((THRONE_POS.y + 32) / TILE_SIZE)}`),
    true,
    'Ancient Throne approach must be reachable once throne_gate unlocks'
  );
});

test('fast arrow segment-circle check detects high-speed hits without tunneling', () => {
  const res = segmentCircleIntersect(0, 0, 200, 0, 100, 3, 10);
  assert.equal(res.hit, true);
  assert.ok(res.t > 0.4 && res.t < 0.6);

  const miss = segmentCircleIntersect(0, 0, 200, 0, 100, 25, 10);
  assert.equal(miss.hit, false);
});

test('one-arrow mechanic prevents double shooting and supports RMB recall back to held', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);

  const chargeInput = emptyInput();
  chargeInput.shootJustPressed = true;
  chargeInput.shootHeld = true;
  stepGameState(state, world, chargeInput, 0.05);
  assert.equal(state.arrow.state, 'charging');

  const holdInput = emptyInput();
  holdInput.shootHeld = true;
  for (let i = 0; i < 6; i++) stepGameState(state, world, holdInput, 0.05);

  const releaseInput = emptyInput();
  releaseInput.shootJustReleased = true;
  stepGameState(state, world, releaseInput, 0.016);
  assert.equal(state.arrow.state, 'flying');

  const flyX = state.arrow.x;
  const flyY = state.arrow.y;
  const spamShoot = emptyInput();
  spamShoot.shootJustPressed = true;
  spamShoot.shootHeld = true;
  stepGameState(state, world, spamShoot, 0.016);
  assert.equal(state.arrow.state, 'flying');
  assert.ok(state.arrow.x !== flyX || state.arrow.y !== flyY);

  const recallInput = emptyInput();
  recallInput.recallHeld = true;
  for (let i = 0; i < 40 && state.arrow.state !== 'held'; i++) {
    stepGameState(state, world, recallInput, 0.04);
  }
  assert.equal(state.arrow.state, 'held');
});

test('player has strictly 1 HP and dies when struck outside roll invulnerability', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  assert.equal(state.player.hp, 1);

  killPlayer(state, 'guardian');
  assert.equal(state.player.alive, false);
  assert.equal(state.player.hp, 0);
  assert.equal(state.deaths, 1);
  assert.equal(state.lastDefeatBossName, 'The Ancient Guardian');

  resetForRetry(state, world);
  assert.equal(state.player.alive, true);
  assert.equal(state.player.hp, 1);
  assert.equal(state.arrow.state, 'held');
  assert.equal(state.screenState, 'playing');
});

test('roll grants invulnerability frames and Tier 1/2/3 boss seal defeat rules work', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);

  const rollInput = emptyInput();
  rollInput.right = true;
  rollInput.rollJustPressed = true;
  stepGameState(state, world, rollInput, 0.016);
  assert.equal(state.player.animState, 'roll');
  assert.ok(state.player.invulnTimer > 0.15);

  // Tier 1 single-seal boss dies in one clean weak-point hit
  const guardian = state.bosses.guardian;
  guardian.active = true;
  guardian.weakExposed = true;
  const weak = getBossWeakPointWorld(guardian);
  const outcomeG = triggerBossHit(state, guardian, weak.x, weak.y);
  assert.equal(outcomeG, 'killed');
  assert.equal(guardian.dying, true);

  // Tier 2 boss (Buried Matriarch) requires 2 seals (Phase 1 -> Phase 2 -> killed)
  const matriarch = state.bosses.matriarch;
  matriarch.active = true;
  matriarch.weakExposed = true;
  const mWeak = getBossWeakPointWorld(matriarch);
  assert.equal(triggerBossHit(state, matriarch, mWeak.x, mWeak.y), 'phase_break');
  assert.equal(matriarch.phase, 2);
  assert.equal(matriarch.sealsRemaining, 1);
  matriarch.weakExposed = true;
  assert.equal(triggerBossHit(state, matriarch, mWeak.x, mWeak.y), 'killed');

  // Tier 3 boss (Sovereign of the Furnace) requires 3 seals (Phase 1 -> 2 -> 3 -> killed)
  const furnace = state.bosses.furnace;
  furnace.active = true;
  furnace.weakExposed = true;
  const fWeak = getBossWeakPointWorld(furnace);
  assert.equal(triggerBossHit(state, furnace, fWeak.x, fWeak.y), 'phase_break');
  assert.equal(furnace.phase, 2);
  furnace.weakExposed = true;
  assert.equal(triggerBossHit(state, furnace, fWeak.x, fWeak.y), 'phase_break');
  assert.equal(furnace.phase, 3);
  furnace.weakExposed = true;
  assert.equal(triggerBossHit(state, furnace, fWeak.x, fWeak.y), 'killed');
});
