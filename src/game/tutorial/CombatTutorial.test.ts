import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTutorialMovement,
  createActiveTutorialState,
  hasCompletedTutorial,
  markTutorialCompleted,
  recordTutorialDodge,
  recordTutorialRecallComplete,
  recordTutorialSentinelHit,
  TUTORIAL_MOVE_THRESHOLD,
} from './CombatTutorial';
import {
  buildHudSnapshot,
  createInitialGameState,
  enterCombatTutorial,
  exitCombatTutorial,
  killPlayer,
  stepGameState,
} from '../simulation';
import type { InputState } from '../types';
import { createWorld, PLAYER_SPAWN, TILE_SIZE, TUTORIAL_SENTINEL_HOME } from '../world';

function makeEmptyInput(): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    moveX: 0,
    moveY: 0,
    stickAimActive: false,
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

test('tutorial completion flag persists cleanly via storage helpers', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(hasCompletedTutorial(mockStorage), false);
  markTutorialCompleted(mockStorage);
  assert.equal(hasCompletedTutorial(mockStorage), true);
});

test('pure tutorial state machine advances through all 5 combat stages', () => {
  const tut = createActiveTutorialState('first-time', TUTORIAL_SENTINEL_HOME);
  assert.equal(tut.step, 'move');

  assert.equal(advanceTutorialMovement(tut, 20), false);
  assert.equal(tut.step, 'move');
  assert.equal(advanceTutorialMovement(tut, TUTORIAL_MOVE_THRESHOLD), true);
  assert.equal(tut.step, 'dodge');

  assert.equal(recordTutorialDodge(tut), true);
  assert.equal(tut.step, 'shoot');
  assert.equal(tut.sentinel.coreOpen, true);

  assert.equal(recordTutorialSentinelHit(tut), 'advance_recall');
  assert.equal(tut.step, 'recall');

  assert.equal(recordTutorialRecallComplete(tut), true);
  assert.equal(tut.step, 'combat');
  assert.equal(tut.sentinel.hp, 2);

  assert.equal(recordTutorialSentinelHit(tut), 'combat_damage');
  assert.equal(tut.sentinel.hp, 1);
  assert.equal(tut.step, 'combat');

  assert.equal(recordTutorialSentinelHit(tut), 'combat_defeat');
  assert.equal(tut.sentinel.alive, false);
  assert.equal(tut.step, 'complete');
});

test('tutorial combat pauses campaign timer and uses non-lethal safety shield', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  enterCombatTutorial(state, world, 'first-time');
  assert.equal(state.tutorial.active, true);
  assert.equal(state.elapsedRunTime, 0);

  const input = makeEmptyInput();
  stepGameState(state, world, input, 0.05);
  stepGameState(state, world, input, 0.05);
  assert.equal(state.elapsedRunTime, 0, 'Campaign timer must not tick during tutorial');

  state.player.invulnTimer = 0;
  killPlayer(state);
  assert.equal(state.player.alive, true, 'Player should not die to Game Over during tutorial');
  assert.equal(state.deaths, 0, 'Tutorial hits must not increment campaign deaths');
  assert.ok(state.tutorial.hitFeedbackTimer > 0, 'Hit feedback coaching tip should trigger');
});

test('Tomb Resonance Bell starts tutorial in bell-replay mode and preserves campaign progress on exit', () => {
  const world = createWorld();
  const state = createInitialGameState(null, true);
  state.defeatedBosses = ['guardian', 'stag'];
  state.discoveredLoreIds = ['sanctuary_altar', 'tomb_statue'];
  state.deaths = 3;
  state.elapsedRunTime = 142.5;

  const tombBell = world.props.find((p) => p.kind === 'resonance_bell' && p.y < 140 * TILE_SIZE);
  assert.ok(tombBell, 'Your Tomb must contain a resonance_bell');

  state.player.x = tombBell.x;
  state.player.y = tombBell.y + 18;
  const input = makeEmptyInput();
  stepGameState(state, world, input, 0.016);

  const hud = buildHudSnapshot(state, false);
  assert.equal(hud.interactTargetKind, 'bell', 'Standing near Tomb bell should expose bell interact prompt');

  // Press interact at the bell -> enters tutorial replay mode
  input.interactJustPressed = true;
  stepGameState(state, world, input, 0.016);
  assert.equal(state.tutorial.active, true);
  assert.equal(state.tutorial.mode, 'bell-replay');
  const expectedElapsed = state.tutorial.savedSnapshot?.elapsedSeconds ?? 0;
  assert.ok(expectedElapsed >= 142.5 && expectedElapsed < 142.6);

  // Stepping inside tutorial replay must NOT advance campaign timer
  input.interactJustPressed = false;
  stepGameState(state, world, input, 0.05);
  stepGameState(state, world, input, 0.05);

  // Exit tutorial -> returns to Your Tomb with all campaign progress intact
  exitCombatTutorial(state, world, false);
  assert.equal(state.tutorial.active, false);
  assert.deepEqual(state.defeatedBosses, ['guardian', 'stag']);
  assert.deepEqual(state.discoveredLoreIds, ['sanctuary_altar', 'tomb_statue']);
  assert.equal(state.deaths, 3);
  assert.equal(state.elapsedRunTime, expectedElapsed);
  assert.ok(
    Math.hypot(state.player.x - PLAYER_SPAWN.x, state.player.y - PLAYER_SPAWN.y) < 120,
    'Exiting bell replay must place player back inside Your Tomb'
  );
});
