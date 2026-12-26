import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCanvasProjection, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../renderer';
import {
  createInitialGameState,
  resolveManualTouchDrawAngle,
  stepGameState,
} from '../simulation';
import type { InputState } from '../types';
import { createWorld } from '../world';
import { detectMobileDevice } from './DeviceModeManager';

function createEmptyInput(): InputState {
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

test('detectMobileDevice preserves desktop PC mode and detects mobile touch devices accurately', () => {
  // Standard Desktop PC with mouse & keyboard
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      viewportWidth: 1280,
      viewportHeight: 720,
      queryMobile: null,
    }),
    false
  );

  // Desktop PC with touchscreen monitor (large shortestSide > 1024, fine mouse pointer)
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 10,
      viewportWidth: 1920,
      viewportHeight: 1080,
      queryMobile: null,
    }),
    false
  );

  // Phone portrait with coarse pointer
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      viewportWidth: 390,
      viewportHeight: 844,
      queryMobile: null,
    }),
    true
  );

  // Phone landscape with touch points & short side <= 1024
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 5,
      viewportWidth: 844,
      viewportHeight: 390,
      queryMobile: null,
    }),
    true
  );

  // Explicit URL query overrides
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      viewportWidth: 1280,
      viewportHeight: 720,
      queryMobile: '1',
    }),
    true
  );
  assert.equal(
    detectMobileDevice({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      viewportWidth: 390,
      viewportHeight: 844,
      queryMobile: '0',
    }),
    false
  );
});

test('computeCanvasProjection keeps desktop landscape exact and frames portrait mobile with thumb deck', () => {
  const desktop = computeCanvasProjection(1280, 720);
  assert.equal(desktop.isPortraitDeck, false);
  assert.equal(desktop.dw, 1280);
  assert.equal(desktop.dh, 720);
  assert.equal(desktop.dx, 0);
  assert.equal(desktop.dy, 0);
  assert.ok(Math.abs(desktop.scale - 1280 / VIRTUAL_WIDTH) < 1e-6);

  const portrait = computeCanvasProjection(390, 844);
  assert.equal(portrait.isPortraitDeck, true);
  // Visible horizontal span should be comfortably wider than naive cover scaling
  const visibleVirtualW = 390 / portrait.scale;
  assert.ok(visibleVirtualW >= 200 && visibleVirtualW <= 290, `Unexpected portrait visible width: ${visibleVirtualW}`);
  // Lower deck space remains below the rendered arena for dual-stick thumb ergonomics
  const bottomDeckPx = 844 - (portrait.dy + portrait.dh);
  assert.ok(bottomDeckPx >= 120, `Expected ergonomic lower thumb deck, got ${bottomDeckPx}px`);
  assert.ok(portrait.dh <= 844 && portrait.dh >= VIRTUAL_HEIGHT);
});

test('analog touch movement and 360-degree touch aiming drive player simulation accurately', () => {
  const world = createWorld();
  const state = createInitialGameState(null);
  state.screenState = 'playing';

  const startX = state.player.x;
  const startY = state.player.y;

  const input = createEmptyInput();
  input.moveX = 0.8;
  input.moveY = -0.6;
  input.touchAimActive = true;
  input.touchAimAngle = Math.PI / 4;

  for (let i = 0; i < 15; i++) {
    stepGameState(state, world, input, 1 / 60);
  }

  assert.ok(state.player.x > startX + 10, 'Analog right moveX should move player east');
  assert.ok(state.player.y < startY - 6, 'Analog negative moveY should move player north');
  assert.ok(
    Math.abs(state.player.aimAngle - Math.PI / 4) < 0.05,
    `Touch aim angle should be respected, got ${state.player.aimAngle}`
  );
});

test('mobile arrow fires along aimed direction and never snaps to walking direction on release', () => {
  const world = createWorld();
  const state = createInitialGameState(null);
  state.screenState = 'playing';

  // Player walks EAST (angle 0) while aiming NORTH-WEST (-3π/4)
  const aimedAngle = (-3 * Math.PI) / 4;
  const input = createEmptyInput();
  input.moveX = 1;
  input.moveY = 0;
  input.touchAimActive = true;
  input.touchAimAngle = aimedAngle;
  input.shootHeld = true;
  input.shootJustPressed = true;

  // Draw the bow for several frames while walking east
  for (let i = 0; i < 12; i++) {
    stepGameState(state, world, input, 1 / 60);
    input.shootJustPressed = false;
  }
  assert.equal(state.arrow.state, 'charging');

  // Release shot while STILL walking east — even if touchAimActive is cleared right as shootJustReleased fires
  input.shootHeld = false;
  input.shootJustReleased = true;
  input.touchAimActive = false;
  stepGameState(state, world, input, 1 / 60);

  assert.equal(state.arrow.state, 'flying');
  const firedAngle = Math.atan2(state.arrow.vy, state.arrow.vx);
  const angleError = Math.abs(Math.atan2(Math.sin(firedAngle - aimedAngle), Math.cos(firedAngle - aimedAngle)));
  assert.ok(
    angleError < 0.01,
    `Arrow must fly in aimed direction (${aimedAngle.toFixed(3)}), not walking direction (0); got ${firedAngle.toFixed(3)}`
  );
});

test('touch draw aiming is strictly manual and never auto-aims or bends toward an active boss weak point', () => {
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

  // Position player south of the boss, facing strictly EAST (0 rad) — away from the boss to the north (-π/2)
  state.player.x = boss.x;
  state.player.y = boss.y + 80;
  state.player.aimAngle = 0;

  // Starting a quick-tap touch draw without dragging must preserve manual facing (0 rad), never snap to boss (-π/2)
  const resolvedQuickTapAngle = resolveManualTouchDrawAngle(state.player.aimAngle, undefined);
  assert.equal(resolvedQuickTapAngle, 0, 'Quick-tap draw must keep manual aimAngle with zero boss auto-aim');
  assert.equal(
    resolveManualTouchDrawAngle(state.player.aimAngle, Math.PI / 3),
    Math.PI / 3,
    'Explicit drag angle must be respected verbatim'
  );

  // Fire using that manual angle and confirm the arrow flies strictly straight east with zero magnetism toward the boss
  const input = createEmptyInput();
  input.touchAimActive = true;
  input.touchAimAngle = resolvedQuickTapAngle;
  input.shootHeld = true;
  input.shootJustPressed = true;
  stepGameState(state, world, input, 1 / 60);
  input.shootJustPressed = false;
  for (let i = 0; i < 6; i++) {
    stepGameState(state, world, input, 1 / 60);
  }
  input.shootHeld = false;
  input.shootJustReleased = true;
  stepGameState(state, world, input, 1 / 60);
  input.shootJustReleased = false;
  input.touchAimActive = false;

  assert.equal(state.arrow.state, 'flying');
  const launchAngle = Math.atan2(state.arrow.vy, state.arrow.vx);
  assert.ok(Math.abs(launchAngle) < 0.001, `Arrow must launch strictly east (0 rad), got ${launchAngle}`);

  // Step flight for 12 frames — arrow trajectory must never bend toward the boss or hit its weak point
  const initialSeals = boss.sealsRemaining;
  for (let i = 0; i < 12; i++) {
    stepGameState(state, world, input, 1 / 60);
  }
  assert.equal(boss.sealsRemaining, initialSeals, 'Off-target manual shot must not magnetize into boss');
  assert.ok(Math.abs(state.arrow.vy) < 0.001, 'Flying arrow must have zero vertical homing/magnetism toward boss');
});


