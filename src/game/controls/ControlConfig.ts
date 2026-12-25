export type KeyboardAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'shoot'
  | 'recall'
  | 'roll'
  | 'interact'
  | 'pause'
  | 'mute'
  | 'retry';

export type GamepadAction = 'shoot' | 'roll' | 'recall' | 'interact' | 'pause';

export type TouchControlId = 'joystick' | 'shoot' | 'dodge' | 'recall' | 'interact';

export type KeyboardBindings = Record<KeyboardAction, string>;

export interface GamepadBindings {
  shoot: number;
  roll: number;
  recall: number;
  interact: number;
  pause: number;
  swapSticks: boolean;
  deadzone: number;
  isCustom: boolean;
}

export interface TouchControlPlacement {
  /** Center X position as percentage of viewport width (7..93) */
  xPct: number;
  /** Center Y position as percentage of viewport height (12..92) */
  yPct: number;
  /** Uniform scale multiplier (0.7..1.5) */
  scale: number;
}

export type TouchOrientationLayout = Record<TouchControlId, TouchControlPlacement>;

export interface TouchLayoutConfig {
  landscape: TouchOrientationLayout;
  portrait: TouchOrientationLayout;
  opacity: number;
}

export interface ControlConfig {
  version: 1;
  keyboard: KeyboardBindings;
  gamepad: GamepadBindings;
  touch: TouchLayoutConfig;
}

export const CONTROL_CONFIG_STORAGE_KEY = 'eclipse_last_arrow_controls_v1';

export const KEYBOARD_ACTION_ORDER: KeyboardAction[] = [
  'moveUp',
  'moveDown',
  'moveLeft',
  'moveRight',
  'shoot',
  'recall',
  'roll',
  'interact',
  'pause',
  'mute',
  'retry',
];

export const GAMEPAD_ACTION_ORDER: GamepadAction[] = [
  'shoot',
  'roll',
  'recall',
  'interact',
  'pause',
];

export const TOUCH_CONTROL_ORDER: TouchControlId[] = [
  'joystick',
  'shoot',
  'dodge',
  'recall',
  'interact',
];

export const DEFAULT_KEYBOARD_BINDINGS: KeyboardBindings = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  shoot: 'Mouse0',
  recall: 'Mouse2',
  roll: 'Space',
  interact: 'KeyE',
  pause: 'Escape',
  mute: 'KeyM',
  retry: 'KeyR',
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  shoot: 7, // RT / R2
  roll: 1, // B / Circle
  recall: 2, // X / Square
  interact: 3, // Y / Triangle
  pause: 9, // Start / Options
  swapSticks: false,
  deadzone: 0.2,
  isCustom: false,
};

export const DEFAULT_TOUCH_LANDSCAPE: TouchOrientationLayout = {
  joystick: { xPct: 14, yPct: 76, scale: 1.0 },
  shoot: { xPct: 89, yPct: 78, scale: 1.0 },
  dodge: { xPct: 76, yPct: 83, scale: 1.0 },
  recall: { xPct: 88, yPct: 55, scale: 1.0 },
  interact: { xPct: 50, yPct: 75, scale: 1.0 },
};

export const DEFAULT_TOUCH_PORTRAIT: TouchOrientationLayout = {
  joystick: { xPct: 22, yPct: 83, scale: 1.0 },
  shoot: { xPct: 80, yPct: 83, scale: 1.0 },
  dodge: { xPct: 58, yPct: 87, scale: 1.0 },
  recall: { xPct: 82, yPct: 68, scale: 1.0 },
  interact: { xPct: 50, yPct: 62, scale: 1.0 },
};

export function createDefaultControlConfig(): ControlConfig {
  return {
    version: 1,
    keyboard: { ...DEFAULT_KEYBOARD_BINDINGS },
    gamepad: { ...DEFAULT_GAMEPAD_BINDINGS },
    touch: {
      landscape: {
        joystick: { ...DEFAULT_TOUCH_LANDSCAPE.joystick },
        shoot: { ...DEFAULT_TOUCH_LANDSCAPE.shoot },
        dodge: { ...DEFAULT_TOUCH_LANDSCAPE.dodge },
        recall: { ...DEFAULT_TOUCH_LANDSCAPE.recall },
        interact: { ...DEFAULT_TOUCH_LANDSCAPE.interact },
      },
      portrait: {
        joystick: { ...DEFAULT_TOUCH_PORTRAIT.joystick },
        shoot: { ...DEFAULT_TOUCH_PORTRAIT.shoot },
        dodge: { ...DEFAULT_TOUCH_PORTRAIT.dodge },
        recall: { ...DEFAULT_TOUCH_PORTRAIT.recall },
        interact: { ...DEFAULT_TOUCH_PORTRAIT.interact },
      },
      opacity: 0.92,
    },
  };
}

export function clampTouchPlacement(p: Partial<TouchControlPlacement>, fallback: TouchControlPlacement): TouchControlPlacement {
  const xPct = Number.isFinite(p.xPct) ? Math.max(7, Math.min(93, Number(p.xPct))) : fallback.xPct;
  const yPct = Number.isFinite(p.yPct) ? Math.max(12, Math.min(92, Number(p.yPct))) : fallback.yPct;
  const scale = Number.isFinite(p.scale) ? Math.max(0.7, Math.min(1.5, Math.round(Number(p.scale) * 20) / 20)) : fallback.scale;
  return { xPct, yPct, scale };
}

function sanitizeTouchOrientation(
  raw: unknown,
  defaults: TouchOrientationLayout
): TouchOrientationLayout {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, Partial<TouchControlPlacement>>) : {};
  return {
    joystick: clampTouchPlacement(obj.joystick ?? {}, defaults.joystick),
    shoot: clampTouchPlacement(obj.shoot ?? {}, defaults.shoot),
    dodge: clampTouchPlacement(obj.dodge ?? {}, defaults.dodge),
    recall: clampTouchPlacement(obj.recall ?? {}, defaults.recall),
    interact: clampTouchPlacement(obj.interact ?? {}, defaults.interact),
  };
}

function isValidKeyCode(code: unknown): code is string {
  return typeof code === 'string' && code.length > 0 && code.length <= 32;
}

function isValidGamepadButton(btn: unknown): btn is number {
  return typeof btn === 'number' && Number.isInteger(btn) && btn >= 0 && btn <= 31;
}

export function normalizeControlConfig(raw: unknown): ControlConfig {
  const def = createDefaultControlConfig();
  if (!raw || typeof raw !== 'object') return def;
  const data = raw as Partial<ControlConfig>;

  const kb: Partial<KeyboardBindings> =
    data.keyboard && typeof data.keyboard === 'object' ? data.keyboard : {};
  for (const action of KEYBOARD_ACTION_ORDER) {
    const val = kb[action];
    if (isValidKeyCode(val)) {
      def.keyboard[action] = val;
    }
  }

  const gp: Partial<GamepadBindings> =
    data.gamepad && typeof data.gamepad === 'object' ? data.gamepad : {};
  for (const action of GAMEPAD_ACTION_ORDER) {
    const val = gp[action];
    if (isValidGamepadButton(val)) {
      def.gamepad[action] = val;
    }
  }
  if (typeof gp.swapSticks === 'boolean') {
    def.gamepad.swapSticks = gp.swapSticks;
  }
  if (typeof gp.deadzone === 'number' && Number.isFinite(gp.deadzone)) {
    def.gamepad.deadzone = Math.max(0.1, Math.min(0.4, Math.round(gp.deadzone * 100) / 100));
  }
  if (typeof gp.isCustom === 'boolean') {
    def.gamepad.isCustom = gp.isCustom;
  }

  const touch: Partial<TouchLayoutConfig> =
    data.touch && typeof data.touch === 'object' ? data.touch : {};
  def.touch.landscape = sanitizeTouchOrientation(touch.landscape, DEFAULT_TOUCH_LANDSCAPE);
  def.touch.portrait = sanitizeTouchOrientation(touch.portrait, DEFAULT_TOUCH_PORTRAIT);
  if (typeof touch.opacity === 'number' && Number.isFinite(touch.opacity)) {
    def.touch.opacity = Math.max(0.45, Math.min(1.0, Math.round(touch.opacity * 20) / 20));
  }

  return def;
}

export function loadControlConfig(): ControlConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultControlConfig();
    }
    const raw = window.localStorage.getItem(CONTROL_CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultControlConfig();
    return normalizeControlConfig(JSON.parse(raw));
  } catch {
    return createDefaultControlConfig();
  }
}

export function saveControlConfig(config: ControlConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CONTROL_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

/**
 * Rebinds a keyboard/mouse action while swapping with any conflicting action
 * so no action is ever silently left unbound.
 */
export function rebindKeyboardAction(
  config: ControlConfig,
  action: KeyboardAction,
  newCode: string
): ControlConfig {
  if (!isValidKeyCode(newCode)) return config;
  const nextKeyboard: KeyboardBindings = { ...config.keyboard };
  const prevCode = nextKeyboard[action];
  for (const other of KEYBOARD_ACTION_ORDER) {
    if (other !== action && nextKeyboard[other] === newCode) {
      nextKeyboard[other] = prevCode;
      break;
    }
  }
  nextKeyboard[action] = newCode;
  return {
    ...config,
    keyboard: nextKeyboard,
  };
}

/**
 * Rebinds a gamepad button action while swapping with any conflicting action
 * and flagging the gamepad profile as customized.
 */
export function rebindGamepadAction(
  config: ControlConfig,
  action: GamepadAction,
  newButtonIndex: number
): ControlConfig {
  if (!isValidGamepadButton(newButtonIndex)) return config;
  const nextGamepad: GamepadBindings = { ...config.gamepad, isCustom: true };
  const prevBtn = nextGamepad[action];
  for (const other of GAMEPAD_ACTION_ORDER) {
    if (other !== action && nextGamepad[other] === newButtonIndex) {
      nextGamepad[other] = prevBtn;
      break;
    }
  }
  nextGamepad[action] = newButtonIndex;
  return {
    ...config,
    gamepad: nextGamepad,
  };
}

export function updateTouchControlPlacement(
  config: ControlConfig,
  orientation: 'landscape' | 'portrait',
  controlId: TouchControlId,
  patch: Partial<TouchControlPlacement>
): ControlConfig {
  const defaults = orientation === 'portrait' ? DEFAULT_TOUCH_PORTRAIT : DEFAULT_TOUCH_LANDSCAPE;
  const current = config.touch[orientation][controlId];
  const merged = clampTouchPlacement({ ...current, ...patch }, defaults[controlId]);
  return {
    ...config,
    touch: {
      ...config.touch,
      [orientation]: {
        ...config.touch[orientation],
        [controlId]: merged,
      },
    },
  };
}

export function resetKeyboardBindings(config: ControlConfig): ControlConfig {
  return {
    ...config,
    keyboard: { ...DEFAULT_KEYBOARD_BINDINGS },
  };
}

export function resetGamepadBindings(config: ControlConfig): ControlConfig {
  return {
    ...config,
    gamepad: { ...DEFAULT_GAMEPAD_BINDINGS },
  };
}

export function resetTouchLayout(
  config: ControlConfig,
  orientation?: 'landscape' | 'portrait'
): ControlConfig {
  const def = createDefaultControlConfig().touch;
  if (orientation === 'landscape') {
    return {
      ...config,
      touch: { ...config.touch, landscape: def.landscape, opacity: def.opacity },
    };
  }
  if (orientation === 'portrait') {
    return {
      ...config,
      touch: { ...config.touch, portrait: def.portrait, opacity: def.opacity },
    };
  }
  return {
    ...config,
    touch: def,
  };
}

export interface KeyDisplayLabels {
  mouseLeft: string;
  mouseRight: string;
  mouseMiddle: string;
  space: string;
}

export function formatKeyCodeLabel(code: string, labels?: Partial<KeyDisplayLabels>): string {
  if (code === 'Mouse0') return labels?.mouseLeft ?? 'LMB';
  if (code === 'Mouse2') return labels?.mouseRight ?? 'RMB';
  if (code === 'Mouse1') return labels?.mouseMiddle ?? 'MMB';
  if (code === 'Space') return labels?.space ?? 'SPACE';
  if (code === 'Escape') return 'ESC';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'Tab') return 'TAB';
  if (code === 'Enter' || code === 'NumpadEnter') return 'ENTER';
  if (code === 'Backspace') return 'BACKSPACE';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}

export function formatGamepadButtonLabel(buttonIndex: number): string {
  switch (buttonIndex) {
    case 0:
      return 'A / ✕';
    case 1:
      return 'B / ○';
    case 2:
      return 'X / □';
    case 3:
      return 'Y / △';
    case 4:
      return 'LB / L1';
    case 5:
      return 'RB / R1';
    case 6:
      return 'LT / L2';
    case 7:
      return 'RT / R2';
    case 8:
      return 'BACK / SHARE';
    case 9:
      return 'START / OPT';
    case 10:
      return 'L3';
    case 11:
      return 'R3';
    case 12:
      return 'D-UP';
    case 13:
      return 'D-DOWN';
    case 14:
      return 'D-LEFT';
    case 15:
      return 'D-RIGHT';
    case 16:
      return 'HOME';
    default:
      return `BTN ${buttonIndex}`;
  }
}

export function isMouseCode(code: string): boolean {
  return code === 'Mouse0' || code === 'Mouse1' || code === 'Mouse2';
}

export function mouseButtonToCode(button: number): string | null {
  if (button === 0) return 'Mouse0';
  if (button === 1) return 'Mouse1';
  if (button === 2) return 'Mouse2';
  return null;
}

export function replaceBracketedKeyPrompt(prompt: string, keyLabel: string): string {
  if (/^\s*\[[^\]]+\]/.test(prompt)) {
    return prompt.replace(/^\s*\[[^\]]+\]/, `[${keyLabel}]`);
  }
  return `[${keyLabel}] ${prompt}`;
}
