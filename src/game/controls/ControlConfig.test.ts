import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultControlConfig,
  formatGamepadButtonLabel,
  formatKeyCodeLabel,
  normalizeControlConfig,
  rebindGamepadAction,
  rebindKeyboardAction,
  replaceBracketedKeyPrompt,
  resetGamepadBindings,
  resetKeyboardBindings,
  resetTouchLayout,
  updateTouchControlPlacement,
} from './ControlConfig';

test('Keyboard rebinding swaps conflicting keys cleanly and resets to defaults', () => {
  let cfg = createDefaultControlConfig();
  assert.equal(cfg.keyboard.interact, 'KeyE');
  assert.equal(cfg.keyboard.roll, 'Space');

  // Rebind interact to Space -> should swap Space <-> KeyE so roll is never left unbound
  cfg = rebindKeyboardAction(cfg, 'interact', 'Space');
  assert.equal(cfg.keyboard.interact, 'Space');
  assert.equal(cfg.keyboard.roll, 'KeyE');

  // Rebind shoot to a keyboard key (KeyJ)
  cfg = rebindKeyboardAction(cfg, 'shoot', 'KeyJ');
  assert.equal(cfg.keyboard.shoot, 'KeyJ');

  cfg = resetKeyboardBindings(cfg);
  assert.equal(cfg.keyboard.interact, 'KeyE');
  assert.equal(cfg.keyboard.roll, 'Space');
  assert.equal(cfg.keyboard.shoot, 'Mouse0');
});

test('Gamepad rebinding marks profile custom, swaps button conflicts, and clamps deadzone', () => {
  let cfg = createDefaultControlConfig();
  assert.equal(cfg.gamepad.isCustom, false);
  assert.equal(cfg.gamepad.shoot, 7);
  assert.equal(cfg.gamepad.roll, 1);

  cfg = rebindGamepadAction(cfg, 'roll', 7);
  assert.equal(cfg.gamepad.isCustom, true);
  assert.equal(cfg.gamepad.roll, 7);
  assert.equal(cfg.gamepad.shoot, 1);

  const normalized = normalizeControlConfig({
    gamepad: { deadzone: 0.99, swapSticks: true, interact: 5 },
  });
  assert.equal(normalized.gamepad.deadzone, 0.4, 'Deadzone must clamp to <= 0.4');
  assert.equal(normalized.gamepad.swapSticks, true);
  assert.equal(normalized.gamepad.interact, 5);

  const reset = resetGamepadBindings(cfg);
  assert.equal(reset.gamepad.isCustom, false);
  assert.equal(reset.gamepad.shoot, 7);
  assert.equal(reset.gamepad.roll, 1);
});

test('Touch layout clamps coordinates and scales independently per orientation', () => {
  let cfg = createDefaultControlConfig();
  cfg = updateTouchControlPlacement(cfg, 'landscape', 'shoot', {
    xPct: 120,
    yPct: -5,
    scale: 2.5,
  });
  assert.equal(cfg.touch.landscape.shoot.xPct, 93);
  assert.equal(cfg.touch.landscape.shoot.yPct, 12);
  assert.equal(cfg.touch.landscape.shoot.scale, 1.5);
  // Portrait must remain untouched
  assert.equal(cfg.touch.portrait.shoot.xPct, 80);

  cfg = resetTouchLayout(cfg, 'landscape');
  assert.equal(cfg.touch.landscape.shoot.xPct, 89);
  assert.equal(cfg.touch.landscape.shoot.scale, 1.0);
});

test('Key and Gamepad label formatters and bracketed prompt replacement work cleanly', () => {
  assert.equal(formatKeyCodeLabel('KeyF'), 'F');
  assert.equal(formatKeyCodeLabel('Mouse0', { mouseLeft: 'CLIQUE ESQ' }), 'CLIQUE ESQ');
  assert.equal(formatKeyCodeLabel('Space', { space: 'ESPAÇO' }), 'ESPAÇO');
  assert.equal(formatGamepadButtonLabel(3), 'Y / △');
  assert.equal(formatGamepadButtonLabel(7), 'RT / R2');
  assert.equal(replaceBracketedKeyPrompt('[E] Ler', 'F'), '[F] Ler');
  assert.equal(replaceBracketedKeyPrompt('[Y] Read', 'RB / R1'), '[RB / R1] Read');
});
