import assert from 'node:assert/strict';
import test from 'node:test';
import { dist } from './math';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import { createInitialGameState, stepGameState } from './simulation';
import type { BossId, InputState } from './types';
import { isArrowHitValidForWeakPoint, resolveBossWeakPointWorld } from './weakPoints';
import { ARENAS, createWorld, isWorldPointBlocked } from './world';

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

function setupBossArena(bossId: BossId) {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const arena = ARENAS[bossId];
  const boss = state.bosses[bossId];
  state.activeBossId = bossId;
  boss.active = true;
  boss.introTimer = 0;
  boss.state = 'idle';
  boss.cooldownTimer = 0.05;
  state.player.x = arena.center.x;
  state.player.y = arena.center.y + 84;
  return { world, state, boss, arena };
}

test('All 12 bosses telegraph every tide_ring cleanly (no zero-telegraph instant shockwave rings)', () => {
  const input = emptyInput();
  for (const bossId of ALL_BOSS_IDS) {
    const { world, state, boss, arena } = setupBossArena(bossId);
    const seen = new Set<number>();
    const maxPhases = boss.tier === 3 ? 3 : boss.tier === 2 || bossId === 'colossus' ? 2 : 1;

    for (let phase = 1; phase <= maxPhases; phase++) {
      boss.phase = phase;
      boss.cooldownTimer = 0.05;
      for (let i = 0; i < 240; i++) {
        state.player.invulnTimer = 1;
        state.player.x = arena.center.x + Math.cos(i * 0.09) * 88;
        state.player.y = arena.center.y + Math.sin(i * 0.09) * 72;
        stepGameState(state, world, input, 1 / 30);

        for (const h of state.hazards) {
          if (!seen.has(h.id)) {
            seen.add(h.id);
            if (h.kind === 'tide_ring') {
              assert.ok(
                h.telegraphDuration >= 0.25,
                `${bossId} phase ${phase} spawned tide_ring with insufficient telegraph (${h.telegraphDuration}s)`
              );
              assert.equal(
                h.phase,
                'telegraph',
                `${bossId} phase ${phase} must spawn tide_ring in telegraph phase`
              );
            }
          }
        }
      }
    }
  }
});

test('Last Furnace stays anchored during heat_beam channel so beams never detach from the boss', () => {
  const { world, state, boss, arena } = setupBossArena('furnace');
  const input = emptyInput();
  let sawActiveHeatBeam = false;

  for (let phase = 1; phase <= 3; phase++) {
    boss.phase = phase;
    boss.state = 'idle';
    boss.attackIndex = 0; // force cycle 0 (heat_beam)
    boss.cooldownTimer = 0.02;

    for (let i = 0; i < 120; i++) {
      state.player.invulnTimer = 1;
      state.player.x = arena.center.x + Math.sin(i * 0.1) * 95;
      state.player.y = arena.center.y + 72;
      stepGameState(state, world, input, 1 / 30);

      for (const h of state.hazards) {
        if (h.kind === 'heat_beam' && h.phase === 'active') {
          sawActiveHeatBeam = true;
          assert.ok(
            boss.state === 'heat_beam_active' || boss.state === 'heat_beam_windup',
            `Furnace must remain anchored in heat_beam state while heat beams are active (got ${boss.state})`
          );
          const drift = dist(h.x, h.y, boss.x, boss.y);
          assert.ok(drift <= 1, `Heat beam detached from Furnace by ${drift.toFixed(1)}px`);
        }
      }
    }
  }

  assert.equal(sawActiveHeatBeam, true, 'Test should exercise active Furnace heat_beam frames');
});

test('Nameless Tide flood_surge safe island always lands on dry walkable floor and never overlaps weakExposed', () => {
  const { world, state, boss, arena } = setupBossArena('tide');
  const input = emptyInput();
  let floodCount = 0;

  for (let phase = 1; phase <= 3; phase++) {
    boss.phase = phase;
    for (let trial = 0; trial < 4; trial++) {
      boss.state = 'idle';
      boss.attackIndex = 2; // force abyss_surge (cycle 2)
      boss.cooldownTimer = 0.02;
      state.hazards = [];
      state.player.x = arena.center.x + Math.cos(trial * 1.4) * 102;
      state.player.y = arena.center.y + Math.sin(trial * 1.4) * 108;

      const seen = new Set<number>();
      for (let i = 0; i < 110; i++) {
        state.player.invulnTimer = 1;
        stepGameState(state, world, input, 1 / 30);

        for (const h of state.hazards) {
          if (h.kind === 'flood_surge') {
            if (!seen.has(h.id)) {
              seen.add(h.id);
              floodCount++;
              assert.ok(h.targetX !== undefined && h.targetY !== undefined, 'flood_surge must define safe island coords');
              assert.equal(
                isWorldPointBlocked(world, h.targetX!, h.targetY!, 6, false),
                false,
                `flood_surge safe island (${h.targetX!.toFixed(1)}, ${h.targetY!.toFixed(1)}) must lie on walkable dry floor`
              );
            }
            if (h.phase === 'active') {
              assert.equal(
                boss.weakExposed,
                false,
                'Nameless Tide must not waste its weakExposed window while flood_surge is still active'
              );
            }
          }
        }
      }
    }
  }

  assert.ok(floodCount >= 12, `Expected to test >= 12 flood_surge spawns (saw ${floodCount})`);
});

test('Cinder Oracle stays on open floor clear of blocked props and Tier 2 bosses expose on recovery rather than cast windup', () => {
  const input = emptyInput();

  // 1. Oracle dash stays clear of blocked props
  const { world, state, boss: oracle, arena } = setupBossArena('oracle');
  oracle.phase = 2;
  for (let i = 0; i < 360; i++) {
    state.player.invulnTimer = 1;
    state.player.x = arena.center.x + Math.cos(i * 0.08) * 140;
    state.player.y = arena.center.y + Math.sin(i * 0.08) * 90;
    stepGameState(state, world, input, 1 / 30);
    assert.equal(
      isWorldPointBlocked(world, oracle.x, oracle.y, 4, false),
      false,
      `Oracle moved onto blocked tile/prop at (${oracle.x.toFixed(1)}, ${oracle.y.toFixed(1)})`
    );
    if (oracle.state === 'mirror_cast') {
      assert.equal(oracle.weakExposed, false, 'Oracle must stay veiled during mirror_cast windup');
    }
  }

  // 2. Thorned Choir stays closed during petal_bloom cast windup and opens on recover
  const choirSetup = setupBossArena('choir');
  choirSetup.boss.attackIndex = 1; // petal_bloom
  let sawPetalWindup = false;
  let sawChoirRecover = false;
  for (let i = 0; i < 90; i++) {
    choirSetup.state.player.invulnTimer = 1;
    stepGameState(choirSetup.state, choirSetup.world, input, 1 / 30);
    if (choirSetup.boss.state === 'petal_bloom') {
      sawPetalWindup = true;
      assert.equal(choirSetup.boss.weakExposed, false, 'Choir must stay shielded during petal_bloom cast windup');
    }
    if (choirSetup.boss.state === 'recover') {
      sawChoirRecover = true;
      assert.equal(choirSetup.boss.weakExposed, true, 'Choir must expose weak point on recover');
    }
  }
  assert.equal(sawPetalWindup, true);
  assert.equal(sawChoirRecover, true);
});

test('Ashen Colossus accepts south and lateral flank weak-point shots while blocking rear north shots', () => {
  const state = createInitialGameState(null, true);
  const colossus = state.bosses.colossus;
  const w = resolveBossWeakPointWorld(colossus);
  assert.equal(isArrowHitValidForWeakPoint(colossus, w.x, w.y + 45, w.x, w.y), true, 'South hit valid');
  assert.equal(isArrowHitValidForWeakPoint(colossus, w.x + 45, w.y - 5, w.x, w.y), true, 'East lateral flank valid');
  assert.equal(isArrowHitValidForWeakPoint(colossus, w.x - 45, w.y - 5, w.x, w.y), true, 'West lateral flank valid');
  assert.equal(isArrowHitValidForWeakPoint(colossus, w.x, w.y - 45, w.x, w.y), false, 'North rear shot blocked');
});
