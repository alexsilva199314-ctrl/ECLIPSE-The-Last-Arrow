import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_BOSS_IDS, computeUnlockedPassages } from './progression/ElementalProgressionManager';
import {
  createInitialGameState,
  killPlayer,
  resetForRetry,
  returnToTomb,
  stepGameState,
} from './simulation';
import type { BossId, InputState } from './types';
import {
  ARENAS,
  createWorld,
  getArenaSealRects,
  isWorldPointBlocked,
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
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseScreenX: 0,
    mouseScreenY: 0,
    hasMouseMoved: false,
  };
}

/**
 * Finds a walkable starting tile near the arena's walkable interior.
 * (Water arenas have a central water pool, so we pick the entry side of the bridge/ring.)
 */
function getInteriorSafeStart(world: WorldData, bossId: BossId): { x: number; y: number } {
  const arena = ARENAS[bossId];
  const candidates = [
    { x: arena.center.x, y: arena.center.y },
    { x: arena.center.x, y: arena.center.y + 84 },
    { x: arena.center.x, y: arena.center.y - 84 },
    { x: arena.center.x + 84, y: arena.center.y },
    { x: arena.center.x - 84, y: arena.center.y },
  ];
  for (const c of candidates) {
    if (!isWorldPointBlocked(world, c.x, c.y, 6, false)) {
      return c;
    }
  }
  return arena.center;
}

/**
 * Tile-resolution BFS flood fill over walkable space (testing 6px player radius against walls & sealed gates).
 */
function canFloodFillBetween(
  world: WorldData,
  startWorld: { x: number; y: number },
  targetWorld: { x: number; y: number },
  maxSteps = 4500
): boolean {
  const startTx = Math.floor(startWorld.x / TILE_SIZE);
  const startTy = Math.floor(startWorld.y / TILE_SIZE);
  const targetTx = Math.floor(targetWorld.x / TILE_SIZE);
  const targetTy = Math.floor(targetWorld.y / TILE_SIZE);

  const visited = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const queue: number[] = [startTy * WORLD_COLS + startTx];
  visited[startTy * WORLD_COLS + startTx] = 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let head = 0;
  let expanded = 0;
  while (head < queue.length && expanded < maxSteps) {
    const cur = queue[head++];
    expanded++;
    const cx = cur % WORLD_COLS;
    const cy = Math.floor(cur / WORLD_COLS);
    if (Math.abs(cx - targetTx) <= 1 && Math.abs(cy - targetTy) <= 1) {
      return true;
    }

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= WORLD_COLS || ny < 0 || ny >= WORLD_ROWS) continue;
      const nIdx = ny * WORLD_COLS + nx;
      if (visited[nIdx]) continue;
      const wx = nx * TILE_SIZE + TILE_SIZE / 2;
      const wy = ny * TILE_SIZE + TILE_SIZE / 2;
      // Use a small 4px radius so even a narrow 1-tile side gap would be caught!
      if (isWorldPointBlocked(world, wx, wy, 4, false)) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }
  return false;
}

test('All 12 boss arenas are freely accessible before encounter and 100% airtight when sealed', () => {
  const allPassages = computeUnlockedPassages(ALL_BOSS_IDS);

  for (const bossId of ALL_BOSS_IDS) {
    const world = createWorld();
    world.unlockedPassages = [...allPassages];
    const arena = ARENAS[bossId];
    const inside = getInteriorSafeStart(world, bossId);

    // 1. BEFORE encounter: player can walk freely between spawnPos outside and inside the arena
    world.sealedBossId = null;
    assert.equal(
      canFloodFillBetween(world, arena.spawnPos, inside),
      true,
      `Arena ${bossId} should allow free entry from spawnPos before fight`
    );

    // 2. DURING encounter: ALL openings (entrance + exit) must seal with ZERO walkable leaks
    world.sealedBossId = bossId;
    const seals = getArenaSealRects(world, bossId);
    assert.ok(seals.length >= 1, `Arena ${bossId} must have at least 1 seal rect`);

    assert.equal(
      canFloodFillBetween(world, inside, arena.spawnPos),
      false,
      `LEAK DETECTED: Arena ${bossId} allowed flood-fill escape back to spawnPos while sealed!`
    );

    // Also verify no flood-fill tile escapes outside arena.bounds (+1 tile margin for ellipse edge)
    const minTx = Math.floor(arena.bounds.x / TILE_SIZE) - 2;
    const maxTx = Math.ceil((arena.bounds.x + arena.bounds.w) / TILE_SIZE) + 2;
    const minTy = Math.floor(arena.bounds.y / TILE_SIZE) - 2;
    const maxTy = Math.ceil((arena.bounds.y + arena.bounds.h) / TILE_SIZE) + 2;

    const visited = new Uint8Array(WORLD_COLS * WORLD_ROWS);
    const sx = Math.floor(inside.x / TILE_SIZE);
    const sy = Math.floor(inside.y / TILE_SIZE);
    const q: number[] = [sy * WORLD_COLS + sx];
    visited[sy * WORLD_COLS + sx] = 1;
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const cx = cur % WORLD_COLS;
      const cy = Math.floor(cur / WORLD_COLS);
      assert.ok(
        cx >= minTx && cx <= maxTx && cy >= minTy && cy <= maxTy,
        `LEAK DETECTED: Arena ${bossId} flood-fill escaped bounds at tile (${cx},${cy})`
      );
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= WORLD_COLS || ny < 0 || ny >= WORLD_ROWS) continue;
        const ni = ny * WORLD_COLS + nx;
        if (visited[ni]) continue;
        if (isWorldPointBlocked(world, nx * TILE_SIZE + 8, ny * TILE_SIZE + 8, 4, false)) continue;
        visited[ni] = 1;
        q.push(ni);
      }
    }
  }
});

test('Repeated dashing and walking in all 8 directions cannot escape ANY of the 12 sealed arenas', () => {
  const allPassages = computeUnlockedPassages(ALL_BOSS_IDS);
  const directions: Array<{ name: string; up: boolean; down: boolean; left: boolean; right: boolean }> = [
    { name: 'N', up: true, down: false, left: false, right: false },
    { name: 'S', up: false, down: true, left: false, right: false },
    { name: 'E', up: false, down: false, left: false, right: true },
    { name: 'W', up: false, down: false, left: true, right: false },
    { name: 'NE', up: true, down: false, left: false, right: true },
    { name: 'NW', up: true, down: false, left: true, right: false },
    { name: 'SE', up: false, down: true, left: false, right: true },
    { name: 'SW', up: false, down: true, left: true, right: false },
  ];

  for (const bossId of ALL_BOSS_IDS) {
    const world = createWorld();
    const state = createInitialGameState(null, true);
    state.unlockedPassages = [...allPassages];
    world.unlockedPassages = [...allPassages];
    world.sealedBossId = bossId;
    world.sealedGateProgress = 1;
    state.activeBossId = bossId;
    // Keep boss dormant during pure boundary stress test so player doesn't die mid-dash
    state.bosses[bossId].active = false;

    const arena = ARENAS[bossId];
    const start = getInteriorSafeStart(world, bossId);
    const pad = TILE_SIZE * 2;

    for (const dir of directions) {
      state.player.x = start.x;
      state.player.y = start.y;
      state.player.vx = 0;
      state.player.vy = 0;
      state.player.rollTimer = 0;
      state.player.rollCooldown = 0;

      for (let tick = 0; tick < 70; tick++) {
        const inp = emptyInput();
        inp.up = dir.up;
        inp.down = dir.down;
        inp.left = dir.left;
        inp.right = dir.right;
        // Repeatedly trigger roll/dash whenever cooldown resets (including worst-case 0.05s dt!)
        inp.rollJustPressed = tick % 10 === 0;
        inp.rollHeld = inp.rollJustPressed;

        stepGameState(state, world, inp, 0.05);

        assert.ok(
          state.player.x >= arena.bounds.x - pad &&
            state.player.x <= arena.bounds.x + arena.bounds.w + pad &&
            state.player.y >= arena.bounds.y - pad &&
            state.player.y <= arena.bounds.y + arena.bounds.h + pad,
          `DASH ESCAPE in ${bossId} heading ${dir.name} at tick ${tick}: player=(${state.player.x.toFixed(1)}, ${state.player.y.toFixed(1)}) outside bounds`
        );
      }
    }
  }
});

test('Arena lifecycle: triggers on entry, unlocks on defeat, and resets cleanly on Retry and Return to Tomb', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const arena = ARENAS.stag;

  // Step 1: Enter stag arena trigger -> seals arena
  state.player.x = arena.entryTrigger.x + arena.entryTrigger.w / 2;
  state.player.y = arena.entryTrigger.y + arena.entryTrigger.h / 2;
  stepGameState(state, world, emptyInput(), 0.016);
  assert.equal(state.activeBossId, 'stag');
  assert.equal(world.sealedBossId, 'stag');
  assert.ok(world.sealedGateProgress > 0);

  // Step 2: Player dies -> Retry resets sealedBossId and boss state cleanly
  killPlayer(state, 'stag');
  resetForRetry(state, world);
  assert.equal(world.sealedBossId, null);
  assert.equal(world.sealedGateProgress, 0);
  assert.equal(state.activeBossId, null);
  assert.equal(state.bosses.stag.active, false);

  // Step 3: Re-enter, die, and Return to Your Tomb -> resets arena cleanly
  state.player.x = arena.entryTrigger.x + arena.entryTrigger.w / 2;
  state.player.y = arena.entryTrigger.y + arena.entryTrigger.h / 2;
  stepGameState(state, world, emptyInput(), 0.016);
  assert.equal(world.sealedBossId, 'stag');

  killPlayer(state, 'stag');
  returnToTomb(state, world);
  assert.equal(world.sealedBossId, null);
  assert.equal(world.sealedGateProgress, 0);
  assert.equal(state.activeBossId, null);
  assert.equal(state.currentBiome, 'sanctuary');

  // Step 4: Defeat boss -> arena unseals cleanly
  state.player.x = arena.entryTrigger.x + arena.entryTrigger.w / 2;
  state.player.y = arena.entryTrigger.y + arena.entryTrigger.h / 2;
  stepGameState(state, world, emptyInput(), 0.016);
  assert.equal(world.sealedBossId, 'stag');

  state.bosses.stag.defeated = true;
  stepGameState(state, world, emptyInput(), 0.016);
  assert.equal(world.sealedBossId, null);
  assert.equal(world.sealedGateProgress, 0);
});
