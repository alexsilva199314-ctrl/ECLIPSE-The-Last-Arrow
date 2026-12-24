import assert from 'node:assert/strict';
import test from 'node:test';
import { mapArrowCursorVisual, resolveCursorVisibility } from './CursorManager';
import { resolveInterfacePolicy } from './GameStateManager';

test('language selector is restricted strictly to the main menu', () => {
  assert.equal(resolveInterfacePolicy('title').showLanguageSelector, true);
  assert.equal(resolveInterfacePolicy('playing').showLanguageSelector, false);
  assert.equal(resolveInterfacePolicy('paused').showLanguageSelector, false);
  assert.equal(resolveInterfacePolicy('gameover').showLanguageSelector, false);
  assert.equal(resolveInterfacePolicy('victory').showLanguageSelector, false);
});

test('fullscreen button appears on title and playing states', () => {
  assert.equal(resolveInterfacePolicy('title').showFullscreenButton, true);
  assert.equal(resolveInterfacePolicy('playing').showFullscreenButton, true);
  assert.equal(resolveInterfacePolicy('paused').showFullscreenButton, false);
});

test('cursor visibility hides OS cursor only in active gameplay outside UI elements', () => {
  assert.deepEqual(
    resolveCursorVisibility({
      screenState: 'playing',
      hoveringUI: false,
      insideWindow: true,
      hasPointerMoved: true,
    }),
    { hideSystemCursor: true, showCustomArrow: true }
  );

  // Hovering a top-right button during gameplay reveals OS pointer & hides arrowhead
  assert.deepEqual(
    resolveCursorVisibility({
      screenState: 'playing',
      hoveringUI: true,
      insideWindow: true,
      hasPointerMoved: true,
    }),
    { hideSystemCursor: false, showCustomArrow: false }
  );

  // Paused / Title / Gameover / Victory always keep OS cursor visible
  for (const state of ['title', 'paused', 'gameover', 'victory'] as const) {
    assert.deepEqual(
      resolveCursorVisibility({
        screenState: state,
        hoveringUI: false,
        insideWindow: true,
        hasPointerMoved: true,
      }),
      { hideSystemCursor: false, showCustomArrow: false }
    );
  }
});

test('arrow cursor visual state maps cleanly across all arrow states', () => {
  assert.equal(mapArrowCursorVisual('held'), 'ready');
  assert.equal(mapArrowCursorVisual('charging'), 'charging');
  assert.equal(mapArrowCursorVisual('flying'), 'away');
  assert.equal(mapArrowCursorVisual('stuck'), 'away');
  assert.equal(mapArrowCursorVisual('returning'), 'recall');
});
