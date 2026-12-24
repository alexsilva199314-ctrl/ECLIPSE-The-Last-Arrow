import type { ArrowState, GameScreenState } from '../types';

export type ArrowCursorVisual = 'ready' | 'charging' | 'away' | 'recall';

export function mapArrowCursorVisual(arrowState: ArrowState): ArrowCursorVisual {
  if (arrowState === 'charging') return 'charging';
  if (arrowState === 'returning') return 'recall';
  if (arrowState === 'flying' || arrowState === 'stuck') return 'away';
  return 'ready';
}

export interface CursorVisibilityState {
  screenState: GameScreenState;
  hoveringUI: boolean;
  insideWindow: boolean;
  hasPointerMoved: boolean;
}

/**
 * Pure helper determining whether the system cursor should be hidden and whether
 * the custom arrowhead cursor should render.
 */
export function resolveCursorVisibility(ctx: CursorVisibilityState): {
  hideSystemCursor: boolean;
  showCustomArrow: boolean;
} {
  const isPlaying = ctx.screenState === 'playing';
  const hideSystemCursor = isPlaying && !ctx.hoveringUI;
  const showCustomArrow = isPlaying && !ctx.hoveringUI && ctx.insideWindow && ctx.hasPointerMoved;
  return { hideSystemCursor, showCustomArrow };
}

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [data-ui-interactive="true"]';

/**
 * Coordinates the system cursor visibility and zero-latency DOM transform for
 * the custom dark-fantasy pixel-art arrowhead cursor without triggering React re-renders.
 */
export class CursorManager {
  private cursorEl: HTMLElement | null = null;
  private screenState: GameScreenState = 'title';
  private arrowState: ArrowState = 'held';
  private clientX = 0;
  private clientY = 0;
  private aimAngle = -Math.PI / 2;
  private hoveringUI = false;
  private insideWindow = true;
  private hasPointerMoved = false;
  private mobileDisabled = false;
  private attached = false;

  public bindElement(el: HTMLElement | null): void {
    this.cursorEl = el;
    this.applyDOM();
  }

  public setMobileMode(isMobile: boolean): void {
    if (this.mobileDisabled === isMobile) return;
    this.mobileDisabled = isMobile;
    this.applyDOM();
  }

  public attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('mousemove', this.onMouseMoveFallback, { passive: true });
    document.addEventListener('mouseleave', this.onPointerLeave);
    document.addEventListener('mouseenter', this.onPointerEnter);
    window.addEventListener('blur', this.onWindowBlur);
    this.applyDOM();
  }

  public setScreenState(next: GameScreenState): void {
    if (next === this.screenState) return;
    this.screenState = next;
    // Reset hover lock when leaving/entering playing so cursor updates cleanly
    if (next !== 'playing') {
      this.hoveringUI = false;
    } else {
      this.recheckHoverAtCurrentPoint();
    }
    this.applyDOM();
  }

  public setArrowState(next: ArrowState): void {
    if (next === this.arrowState) return;
    this.arrowState = next;
    if (this.cursorEl) {
      this.cursorEl.dataset.arrowVisual = mapArrowCursorVisual(next);
    }
  }

  public setAimAngle(angleRad: number): void {
    if (!Number.isFinite(angleRad)) return;
    this.aimAngle = angleRad;
    this.updateTransform();
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (!target || !(target instanceof Element)) return false;
    return Boolean(target.closest(INTERACTIVE_SELECTOR));
  }

  private recheckHoverAtCurrentPoint(): void {
    if (!this.hasPointerMoved || typeof document === 'undefined') return;
    const el = document.elementFromPoint(this.clientX, this.clientY);
    this.hoveringUI = this.isInteractiveTarget(el);
  }

  private handlePointerUpdate(x: number, y: number, target: EventTarget | null): void {
    if (this.mobileDisabled) return;
    this.clientX = x;
    this.clientY = y;
    this.insideWindow = true;
    this.hasPointerMoved = true;
    this.hoveringUI = this.isInteractiveTarget(target);
    this.applyDOM();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    this.handlePointerUpdate(e.clientX, e.clientY, e.target);
  };

  private onMouseMoveFallback = (e: MouseEvent): void => {
    this.handlePointerUpdate(e.clientX, e.clientY, e.target);
  };

  private onPointerLeave = (): void => {
    this.insideWindow = false;
    this.applyDOM();
  };

  private onPointerEnter = (): void => {
    this.insideWindow = true;
    this.applyDOM();
  };

  private onWindowBlur = (): void => {
    this.insideWindow = false;
    this.applyDOM();
  };

  private updateTransform(): void {
    if (!this.cursorEl || this.mobileDisabled) return;
    // Tip of arrowhead is anchored at (0,0) in SVG coordinates and points along +X (0 rad),
    // so translating to (clientX, clientY) and rotating by aimAngle puts the sharp tip
    // EXACTLY at the mouse coordinates while pointing away from the archer along the aim ray.
    this.cursorEl.style.transform = `translate3d(${this.clientX}px, ${this.clientY}px, 0) rotate(${this.aimAngle}rad)`;
  }

  private applyDOM(): void {
    if (this.mobileDisabled) {
      if (typeof document !== 'undefined') {
        document.body.classList.remove('cursor-hidden-active');
      }
      if (this.cursorEl) {
        this.cursorEl.style.opacity = '0';
      }
      return;
    }

    const { hideSystemCursor, showCustomArrow } = resolveCursorVisibility({
      screenState: this.screenState,
      hoveringUI: this.hoveringUI,
      insideWindow: this.insideWindow,
      hasPointerMoved: this.hasPointerMoved,
    });

    if (typeof document !== 'undefined') {
      document.body.classList.toggle('cursor-hidden-active', hideSystemCursor);
    }

    if (this.cursorEl) {
      this.cursorEl.dataset.arrowVisual = mapArrowCursorVisual(this.arrowState);
      this.cursorEl.style.opacity = showCustomArrow ? '1' : '0';
      if (showCustomArrow) {
        this.updateTransform();
      }
    }
  }

  public destroy(): void {
    if (this.attached && typeof window !== 'undefined') {
      window.removeEventListener('pointermove', this.onPointerMove);
      window.removeEventListener('mousemove', this.onMouseMoveFallback);
      document.removeEventListener('mouseleave', this.onPointerLeave);
      document.removeEventListener('mouseenter', this.onPointerEnter);
      window.removeEventListener('blur', this.onWindowBlur);
      this.attached = false;
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('cursor-hidden-active');
    }
    this.cursorEl = null;
  }
}
