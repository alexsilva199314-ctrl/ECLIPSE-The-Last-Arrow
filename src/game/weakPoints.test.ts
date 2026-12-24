import assert from 'node:assert/strict';
import test from 'node:test';
import { createBosses, getBossWeakPointWorld } from './bosses';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import { createInitialGameState, stepGameState } from './simulation';
import type { InputState } from './types';
import {
  isArrowEnRouteToOpenWeakPoint,
  isArrowHitValidForWeakPoint,
  resolveBossWeakPointWorld,
  WEAK_POINT_SPECS,
} from './weakPoints';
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

test('All 12 bosses have unique weak-point motifs and synchronized world coordinates', () => {
  const bosses = createBosses();
  const motifs = new Set<string>();

  assert.equal(ALL_BOSS_IDS.length, 12);
  for (const id of ALL_BOSS_IDS) {
    const spec = WEAK_POINT_SPECS[id];
    const boss = bosses[id];
    assert.ok(spec, `Missing weak-point spec for ${id}`);
    assert.ok(boss, `Missing boss entity for ${id}`);
    motifs.add(spec.motif);

    // Local weakOffset & weakRadius on entity must match the single source of truth
    assert.equal(boss.weakOffset.x, spec.offset.x);
    assert.equal(boss.weakOffset.y, spec.offset.y);
    assert.equal(boss.weakRadius, spec.radius);

    const w1 = getBossWeakPointWorld(boss);
    const w2 = resolveBossWeakPointWorld(boss);
    assert.equal(w1.x, w2.x);
    assert.equal(w1.y, w2.y);
    assert.equal(w1.radius, w2.radius);
  }

  // Every single one of the 12 bosses has its own distinct motif
  assert.equal(motifs.size, 12);
});

test('Directional weak points validate front/open approach and block rear armored shots', () => {
  const bosses = createBosses();

  // Guardian opens southward (+Y)
  const guardian = bosses.guardian;
  const gw = resolveBossWeakPointWorld(guardian);
  assert.equal(gw.directional, true);
  assert.equal(isArrowHitValidForWeakPoint(guardian, gw.x, gw.y + 40, gw.x, gw.y), true);
  assert.equal(isArrowHitValidForWeakPoint(guardian, gw.x + 22, gw.y + 30, gw.x, gw.y), true);
  // Shot from behind (north -> south) must be rejected by armor
  assert.equal(isArrowHitValidForWeakPoint(guardian, gw.x, gw.y - 40, gw.x, gw.y), false);

  // Hollow Stag forehead sigil flips with facing direction
  const stag = bosses.stag;
  stag.facing = 1;
  const swRight = resolveBossWeakPointWorld(stag);
  assert.equal(swRight.x, stag.x + 12);
  assert.equal(swRight.y, stag.y - 20);
  assert.equal(isArrowHitValidForWeakPoint(stag, swRight.x + 35, swRight.y, swRight.x, swRight.y), true);
  assert.equal(isArrowHitValidForWeakPoint(stag, swRight.x - 35, swRight.y, swRight.x, swRight.y), false);

  stag.facing = -1;
  const swLeft = resolveBossWeakPointWorld(stag);
  assert.equal(swLeft.x, stag.x - 12);
  assert.equal(isArrowHitValidForWeakPoint(stag, swLeft.x - 35, swLeft.y, swLeft.x, swLeft.y), true);
  assert.equal(isArrowHitValidForWeakPoint(stag, swLeft.x + 35, swLeft.y, swLeft.x, swLeft.y), false);

  // Drowned King weak point tracks vertical rise out of water cleanly
  const king = bosses.king;
  king.submerged = 0;
  const kwSurfaced = resolveBossWeakPointWorld(king);
  king.submerged = 1;
  const kwSubmerged = resolveBossWeakPointWorld(king);
  assert.ok(kwSurfaced.y < kwSubmerged.y - 15);
});

test('Omni-directional bosses accept weak-point hits from all 360-degree angles', () => {
  const bosses = createBosses();
  const omniIds = ['worldroot', 'choir', 'saint', 'leviathan', 'tide', 'oracle'] as const;

  for (const id of omniIds) {
    const boss = bosses[id];
    const w = resolveBossWeakPointWorld(boss);
    assert.equal(w.directional, false);
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = (deg * Math.PI) / 180;
      assert.equal(
        isArrowHitValidForWeakPoint(boss, w.x + Math.cos(rad) * 40, w.y + Math.sin(rad) * 40, w.x, w.y),
        true,
        `${id} should accept hit at ${deg} deg`
      );
    }
  }
});

test('Combat feedback strictly distinguishes weak-point hit vs wrong-angle armor deflection', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  const boss = state.bosses.guardian;
  state.activeBossId = 'guardian';
  boss.active = true;
  boss.introTimer = 0;
  boss.weakExposed = true;
  boss.weakExposeAmount = 1;
  boss.state = 'recover';
  boss.stateTimer = 5;

  const weak = getBossWeakPointWorld(boss);

  // 1. Fire arrow from BEHIND (north -> south) into Guardian's closed armored back
  state.arrow.state = 'flying';
  state.arrow.x = weak.x;
  state.arrow.y = weak.y - 14;
  state.arrow.prevX = weak.x;
  state.arrow.prevY = weak.y - 14;
  state.arrow.vx = 0;
  state.arrow.vy = 420;
  state.arrow.angle = Math.PI / 2;
  state.soundQueue = [];

  stepGameState(state, world, emptyInput(), 0.04);

  assert.equal(boss.sealsRemaining, boss.maxSeals, 'Rear shot must not damage directional boss');
  assert.equal(boss.dying, false);
  assert.ok(boss.armorDeflectFlash > 0, 'Armored hit should trigger metallic armorDeflectFlash');
  assert.equal(state.hitstopTimer, 0, 'Armored hit must not trigger hitstop');
  assert.ok(
    state.soundQueue.some((s) => s.type === 'arrow_deflect'),
    'Armored hit must emit arrow_deflect sound'
  );
  assert.equal(
    state.soundQueue.some((s) => s.type === 'boss_hit'),
    false,
    'Armored hit must not emit boss_hit sound'
  );

  // 2. Fire arrow from FRONT (south -> north) into Guardian's open chest crystal
  state.soundQueue = [];
  state.arrow.state = 'flying';
  state.arrow.x = weak.x;
  state.arrow.y = weak.y + 14;
  state.arrow.prevX = weak.x;
  state.arrow.prevY = weak.y + 14;
  state.arrow.vx = 0;
  state.arrow.vy = -420;
  state.arrow.angle = -Math.PI / 2;

  stepGameState(state, world, emptyInput(), 0.04);

  assert.equal(boss.sealsRemaining, 0, 'Frontal open-angle shot must break seal');
  assert.equal(boss.dying, true);
  assert.ok(boss.hitFlash > 0, 'Weak-point hit must trigger boss hitFlash');
  assert.ok(state.hitstopTimer > 0, 'Weak-point hit must trigger impact hitstop');
  assert.ok(
    state.soundQueue.some((s) => s.type === 'boss_hit'),
    'Weak-point hit must emit boss_hit sound'
  );
});

test('Space dash triggers once per press with consistent i-frames and cooldown, ignoring mid-roll spam', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.player.invulnTimer = 0;

  // Single dash press moving right
  const dashInput = emptyInput();
  dashInput.right = true;
  dashInput.rollJustPressed = true;
  dashInput.rollHeld = true;
  state.soundQueue = [];

  stepGameState(state, world, dashInput, 0.016);
  assert.equal(state.player.animState, 'roll');
  assert.ok(state.player.rollTimer > 0.2);
  assert.ok(state.player.invulnTimer >= state.player.rollTimer, 'Dash must grant i-frames');
  assert.equal(
    state.soundQueue.filter((s) => s.type === 'roll').length,
    1,
    'Exactly one dash sound on initial press'
  );

  // Spamming rollJustPressed mid-roll must NOT queue a second accidental dash
  const spamInput = emptyInput();
  spamInput.right = true;
  spamInput.rollJustPressed = true;
  state.soundQueue = [];
  stepGameState(state, world, spamInput, 0.05);
  assert.equal(state.player.rollBuffer, 0, 'Mid-roll press must not buffer an accidental second dash');

  // Step through the rest of the roll + cooldown with no input -> must NOT auto-chain another dash
  state.soundQueue = [];
  for (let i = 0; i < 20; i++) {
    stepGameState(state, world, emptyInput(), 0.03);
  }
  assert.equal(
    state.soundQueue.filter((s) => s.type === 'roll').length,
    0,
    'No chained dash should fire automatically after cooldown'
  );
  assert.equal(state.player.rollCooldown, 0);

  // Now a clean new Space press triggers immediately
  const secondDash = emptyInput();
  secondDash.up = true;
  secondDash.rollJustPressed = true;
  state.soundQueue = [];
  stepGameState(state, world, secondDash, 0.016);
  assert.equal(state.player.animState, 'roll');
  assert.equal(state.soundQueue.filter((s) => s.type === 'roll').length, 1);
});

test('Full-range arrow aimed at exposed weak point from open side hits cleanly on ALL 12 bosses (no outer-body interception)', () => {
  for (const id of ALL_BOSS_IDS) {
    const world = createWorld();
    const state = createInitialGameState(null, true);
    const boss = state.bosses[id];
    state.activeBossId = id;
    boss.active = true;
    boss.introTimer = 0;
    boss.submerged = 0;
    boss.weakExposed = true;
    boss.weakExposeAmount = 1;
    boss.shieldActive = false;
    boss.state = id === 'stag' ? 'stunned' : id === 'king' ? 'exposed_rise' : 'recover';
    boss.stateTimer = 5;

    const weak = resolveBossWeakPointWorld(boss);
    // Fire from 95px outside the boss along its open side (south for south/omni, facing side for Stag)
    const approachAngle = weak.directional ? weak.openAngle : Math.PI / 2;
    const startX = weak.x + Math.cos(approachAngle) * 95;
    const startY = weak.y + Math.sin(approachAngle) * 95;
    const dx = weak.x - startX;
    const dy = weak.y - startY;
    const len = Math.hypot(dx, dy);
    const vx = (dx / len) * 440;
    const vy = (dy / len) * 440;

    const bodyEdgeX = weak.x + Math.cos(approachAngle) * boss.radius;
    const bodyEdgeY = weak.y + Math.sin(approachAngle) * boss.radius;
    assert.equal(
      isArrowEnRouteToOpenWeakPoint(boss, bodyEdgeX, bodyEdgeY, vx, vy),
      true,
      `${id} must allow open-side arrow trajectory to pass outer body shell into exposed weak point`
    );

    // Keep player safely away from boss while stepping 60 FPS flight
    state.player.x = startX;
    state.player.y = startY;
    state.arrow.state = 'flying';
    state.arrow.x = startX;
    state.arrow.y = startY;
    state.arrow.prevX = startX;
    state.arrow.prevY = startY;
    state.arrow.vx = vx;
    state.arrow.vy = vy;
    state.arrow.angle = Math.atan2(vy, vx);
    state.soundQueue = [];

    let deflected = false;
    let hitWeak = false;
    const initialSeals = boss.sealsRemaining;
    for (let f = 0; f < 30; f++) {
      state.soundQueue = [];
      stepGameState(state, world, emptyInput(), 1 / 60);
      if (state.soundQueue.some((s) => s.type === 'arrow_deflect')) deflected = true;
      if (boss.sealsRemaining < initialSeals) {
        hitWeak = true;
        break;
      }
    }

    assert.equal(deflected, false, `${id} must NOT deflect an arrow aimed cleanly at its open exposed weak point`);
    assert.equal(hitWeak, true, `${id} must register a weak-point hit from 95px away`);
  }
});

test('Hollow Stag wall-stun always recoils inward and turns its forehead sigil into the glade, and Furnace arms track its body', () => {
  // 1. Hollow Stag wall crash
  const world1 = createWorld();
  const state1 = createInitialGameState(null, true);
  const stag = state1.bosses.stag;
  state1.activeBossId = 'stag';
  stag.active = true;
  stag.introTimer = 0;
  stag.state = 'charging';
  stag.stateTimer = 1;
  stag.x = ARENAS.stag.center.x + 150;
  stag.y = ARENAS.stag.center.y;
  stag.chargeDirX = 1;
  stag.chargeDirY = 0;
  stag.facing = 1;
  state1.player.x = ARENAS.stag.center.x - 90;
  state1.player.y = ARENAS.stag.center.y;

  for (let i = 0; i < 6; i++) {
    stepGameState(state1, world1, emptyInput(), 1 / 60);
  }
  assert.equal(stag.state, 'stunned');
  assert.equal(stag.weakExposed, true);
  assert.equal(stag.facing, -1, 'Stag stunned at east edge must turn westward toward glade center');
  assert.ok(stag.x <= ARENAS.stag.center.x + 135, 'Stag should recoil cleanly inside the glade');

  // 2. Last Furnace spawns north of center with ample south room and updates piston arms
  const world2 = createWorld();
  const state2 = createInitialGameState(null, true);
  const furnace = state2.bosses.furnace;
  assert.ok(
    furnace.y < ARENAS.furnace.center.y,
    'Furnace must spawn north of arena center so south-facing core has generous maneuvering room'
  );
  state2.activeBossId = 'furnace';
  furnace.active = true;
  furnace.introTimer = 0;
  furnace.state = 'idle';
  furnace.cooldownTimer = 5;
  state2.player.x = ARENAS.furnace.center.x + 100;
  state2.player.y = ARENAS.furnace.center.y + 80;
  const startLeftArmX = furnace.leftArm.x;

  for (let i = 0; i < 40; i++) {
    stepGameState(state2, world2, emptyInput(), 1 / 60);
  }
  assert.ok(
    furnace.leftArm.x > startLeftArmX + 5,
    'Furnace left piston arm must smoothly track its torso movement'
  );
});

