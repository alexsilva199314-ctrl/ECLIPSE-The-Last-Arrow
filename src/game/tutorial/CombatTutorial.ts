import type { BossId, PassageId, Vec2 } from '../types';

export const TUTORIAL_STORAGE_KEY = 'eclipse_tutorial_completed_v1';

export type TutorialMode = 'first-time' | 'bell-replay';

export type TutorialStep =
  | 'move'
  | 'dodge'
  | 'shoot'
  | 'recall'
  | 'combat'
  | 'complete';

export const TUTORIAL_MOVE_THRESHOLD = 48;
export const TUTORIAL_SENTINEL_MAX_HP = 2;
export const TUTORIAL_COMPLETE_DELAY = 1.85;

export interface TutorialSentinelState {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlashTimer: number;
  state: 'idle' | 'telegraph_orb' | 'telegraph_slam' | 'recover' | 'defeated';
  stateTimer: number;
  attackIndex: number;
  facingAngle: number;
  coreOpen: boolean;
  pulseTimer: number;
}

export interface TutorialReturnSnapshot {
  playerPos: Vec2;
  defeatedBosses: BossId[];
  unlockedPassages: PassageId[];
  discoveredLoreIds: string[];
  deaths: number;
  elapsedSeconds: number;
  lastCheckpoint: Vec2;
}

export interface TutorialState {
  active: boolean;
  mode: TutorialMode;
  step: TutorialStep;
  moveDistance: number;
  dodged: boolean;
  shotHit: boolean;
  recalled: boolean;
  sentinel: TutorialSentinelState;
  completeTimer: number;
  hitFeedbackTimer: number;
  stepBannerTimer: number;
  dodgePromptTimer: number;
  savedSnapshot: TutorialReturnSnapshot | null;
}

export interface TutorialHudSummary {
  active: boolean;
  mode: TutorialMode;
  step: TutorialStep;
  stepIndex: number;
  totalSteps: number;
  sentinelHp: number;
  sentinelMaxHp: number;
  hitFeedbackActive: boolean;
  completeTimer: number;
}

export function hasCompletedTutorial(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return false;
    const raw = store.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return false;
    if (raw === '1' || raw === 'true') return true;
    const parsed = JSON.parse(raw) as { completed?: boolean };
    return Boolean(parsed?.completed);
  } catch {
    return false;
  }
}

export function markTutorialCompleted(storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return;
    store.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify({ completed: true }));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function createTutorialSentinel(home: Vec2): TutorialSentinelState {
  return {
    x: home.x,
    y: home.y,
    homeX: home.x,
    homeY: home.y,
    radius: 15,
    hp: TUTORIAL_SENTINEL_MAX_HP,
    maxHp: TUTORIAL_SENTINEL_MAX_HP,
    alive: true,
    hitFlashTimer: 0,
    state: 'idle',
    stateTimer: 1.4,
    attackIndex: 0,
    facingAngle: Math.PI / 2,
    coreOpen: false,
    pulseTimer: 0,
  };
}

export function createInactiveTutorialState(sentinelHome: Vec2 = { x: 0, y: 0 }): TutorialState {
  return {
    active: false,
    mode: 'first-time',
    step: 'move',
    moveDistance: 0,
    dodged: false,
    shotHit: false,
    recalled: false,
    sentinel: createTutorialSentinel(sentinelHome),
    completeTimer: 0,
    hitFeedbackTimer: 0,
    stepBannerTimer: 0,
    dodgePromptTimer: 0,
    savedSnapshot: null,
  };
}

export function createActiveTutorialState(
  mode: TutorialMode,
  sentinelHome: Vec2,
  savedSnapshot: TutorialReturnSnapshot | null = null
): TutorialState {
  return {
    active: true,
    mode,
    step: 'move',
    moveDistance: 0,
    dodged: false,
    shotHit: false,
    recalled: false,
    sentinel: createTutorialSentinel(sentinelHome),
    completeTimer: 0,
    hitFeedbackTimer: 0,
    stepBannerTimer: 0.9,
    dodgePromptTimer: 0.65,
    savedSnapshot,
  };
}

export function getTutorialStepIndex(step: TutorialStep): number {
  switch (step) {
    case 'move':
      return 1;
    case 'dodge':
      return 2;
    case 'shoot':
      return 3;
    case 'recall':
      return 4;
    case 'combat':
    case 'complete':
      return 5;
  }
}

export function advanceTutorialMovement(tutorial: TutorialState, movedDist: number): boolean {
  if (!tutorial.active || tutorial.step !== 'move' || movedDist <= 0) return false;
  tutorial.moveDistance += movedDist;
  if (tutorial.moveDistance >= TUTORIAL_MOVE_THRESHOLD) {
    tutorial.step = 'dodge';
    tutorial.stepBannerTimer = 1.0;
    tutorial.dodgePromptTimer = 0.55;
    return true;
  }
  return false;
}

export function recordTutorialDodge(tutorial: TutorialState): boolean {
  if (!tutorial.active || tutorial.step !== 'dodge') return false;
  tutorial.dodged = true;
  tutorial.step = 'shoot';
  tutorial.stepBannerTimer = 1.0;
  tutorial.sentinel.coreOpen = true;
  return true;
}

export function recordTutorialSentinelHit(
  tutorial: TutorialState
): 'none' | 'advance_recall' | 'combat_damage' | 'combat_defeat' {
  if (!tutorial.active || !tutorial.sentinel.alive) return 'none';

  tutorial.sentinel.hitFlashTimer = 0.34;

  if (tutorial.step === 'shoot') {
    tutorial.shotHit = true;
    tutorial.step = 'recall';
    tutorial.stepBannerTimer = 1.0;
    return 'advance_recall';
  }

  if (tutorial.step === 'combat') {
    tutorial.sentinel.hp = Math.max(0, tutorial.sentinel.hp - 1);
    if (tutorial.sentinel.hp <= 0) {
      tutorial.sentinel.alive = false;
      tutorial.sentinel.state = 'defeated';
      tutorial.sentinel.coreOpen = false;
      tutorial.step = 'complete';
      tutorial.completeTimer = TUTORIAL_COMPLETE_DELAY;
      tutorial.stepBannerTimer = 1.2;
      return 'combat_defeat';
    }
    return 'combat_damage';
  }

  return 'none';
}

export function recordTutorialRecallComplete(tutorial: TutorialState): boolean {
  if (!tutorial.active || tutorial.step !== 'recall') return false;
  tutorial.recalled = true;
  tutorial.step = 'combat';
  tutorial.stepBannerTimer = 1.1;
  tutorial.sentinel.hp = tutorial.sentinel.maxHp;
  tutorial.sentinel.alive = true;
  tutorial.sentinel.coreOpen = true;
  tutorial.sentinel.state = 'idle';
  tutorial.sentinel.stateTimer = 0.9;
  return true;
}

export function buildTutorialHudSummary(tutorial: TutorialState): TutorialHudSummary {
  return {
    active: tutorial.active,
    mode: tutorial.mode,
    step: tutorial.step,
    stepIndex: getTutorialStepIndex(tutorial.step),
    totalSteps: 5,
    sentinelHp: tutorial.sentinel.hp,
    sentinelMaxHp: tutorial.sentinel.maxHp,
    hitFeedbackActive: tutorial.hitFeedbackTimer > 0,
    completeTimer: tutorial.completeTimer,
  };
}
