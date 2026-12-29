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

export interface ControlConfig {
  version: 1;
  keyboard: KeyboardBindings;
  gamepad: GamepadBindings;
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

export function createDefaultControlConfig(): ControlConfig {
  return {
    version: 1,
    keyboard: { ...DEFAULT_KEYBOARD_BINDINGS },
    gamepad: { ...DEFAULT_GAMEPAD_BINDINGS },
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
