import type { GameScreenState } from '../types';

export interface InterfacePolicy {
  screenState: GameScreenState;
  showLanguageSelector: boolean;
  showUtilityControls: boolean;
  showFullscreenButton: boolean;
  allowCustomCursor: boolean;
  hideSystemCursorInPlay: boolean;
}

/**
 * Pure policy mapper deriving interface & cursor visibility strictly from the
 * active GameScreenState. Kept pure so it can be unit-tested independently.
 */
export function resolveInterfacePolicy(screenState: GameScreenState): InterfacePolicy {
  const isTitle = screenState === 'title';
  const isPlaying = screenState === 'playing';
  return {
    screenState,
    showLanguageSelector: isTitle,
    showUtilityControls: isPlaying,
    showFullscreenButton: isTitle || isPlaying,
    allowCustomCursor: isPlaying,
    hideSystemCursorInPlay: isPlaying,
  };
}

export class GameStateManager {
  private currentState: GameScreenState;
  private listeners = new Set<(state: GameScreenState, policy: InterfacePolicy) => void>();

  constructor(initialState: GameScreenState = 'title') {
    this.currentState = initialState;
  }

  public get state(): GameScreenState {
    return this.currentState;
  }

  public get policy(): InterfacePolicy {
    return resolveInterfacePolicy(this.currentState);
  }

  public setState(next: GameScreenState): void {
    if (next === this.currentState) return;
    this.currentState = next;
    const policy = this.policy;
    for (const listener of this.listeners) {
      listener(next, policy);
    }
  }

  public subscribe(listener: (state: GameScreenState, policy: InterfacePolicy) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentState, this.policy);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public destroy(): void {
    this.listeners.clear();
  }
}
