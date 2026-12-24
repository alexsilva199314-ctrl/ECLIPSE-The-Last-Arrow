import type { ArrowState, GameScreenState } from '../types';
import { CursorManager } from './CursorManager';
import { FullscreenManager } from './FullscreenManager';
import { GameStateManager, type InterfacePolicy } from './GameStateManager';

export interface InterfaceSnapshot {
  policy: InterfacePolicy;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
}

/**
 * Single coordinator uniting GameStateManager, FullscreenManager, and CursorManager
 * so there are never duplicate listeners or conflicting cursor states across screens.
 */
export class InterfaceManager {
  public readonly stateManager: GameStateManager;
  public readonly fullscreenManager: FullscreenManager;
  public readonly cursorManager: CursorManager;
  private listeners = new Set<(snap: InterfaceSnapshot) => void>();
  private unsubs: Array<() => void> = [];

  constructor(fullscreenTargetGetter: () => HTMLElement = () => document.documentElement) {
    this.stateManager = new GameStateManager('title');
    this.fullscreenManager = new FullscreenManager(fullscreenTargetGetter);
    this.cursorManager = new CursorManager();
  }

  public attach(): void {
    if (this.unsubs.length > 0) return;
    this.cursorManager.attach();
    this.fullscreenManager.attach();

    this.unsubs.push(
      this.stateManager.subscribe((screenState) => {
        this.cursorManager.setScreenState(screenState);
        this.emit();
      })
    );
    this.unsubs.push(
      this.fullscreenManager.subscribe(() => {
        this.emit();
      })
    );
  }

  public getSnapshot(): InterfaceSnapshot {
    return {
      policy: this.stateManager.policy,
      isFullscreen: this.fullscreenManager.isFullscreen,
      fullscreenSupported: this.fullscreenManager.isSupported,
    };
  }

  public subscribe(listener: (snap: InterfaceSnapshot) => void): () => void {
    this.attach();
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public syncScreenState(state: GameScreenState): void {
    this.stateManager.setState(state);
  }

  public syncArrowState(arrowState: ArrowState): void {
    this.cursorManager.setArrowState(arrowState);
  }

  public syncAimAngle(angleRad: number): void {
    this.cursorManager.setAimAngle(angleRad);
  }

  public bindCursorElement(el: HTMLElement | null): void {
    this.cursorManager.bindElement(el);
  }

  public setMobileMode(isMobile: boolean): void {
    this.cursorManager.setMobileMode(isMobile);
  }

  public toggleFullscreen(): Promise<boolean> {
    return this.fullscreenManager.toggle();
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  public destroy(): void {
    for (const unsub of this.unsubs) unsub();
    this.unsubs = [];
    this.listeners.clear();
    this.cursorManager.destroy();
    this.fullscreenManager.destroy();
    this.stateManager.destroy();
  }
}
