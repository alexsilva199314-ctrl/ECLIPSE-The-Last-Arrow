import { useEffect, useState } from 'react';

export interface DeviceModeSnapshot {
  isMobile: boolean;
  isPortrait: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

export interface MobileDetectionInput {
  hasCoarsePointer: boolean;
  maxTouchPoints: number;
  viewportWidth: number;
  viewportHeight: number;
  queryMobile?: string | null;
}

/**
 * Pure deterministic detector deciding whether the game should run in Mobile Edition
 * (dual-stick touch controls, touch-friendly UI, portrait-aware framing) or keep the
 * original Desktop (PC) edition untouched.
 */
export function detectMobileDevice(input: MobileDetectionInput): boolean {
  if (input.queryMobile === '1' || input.queryMobile === 'true') {
    return true;
  }
  if (input.queryMobile === '0' || input.queryMobile === 'false') {
    return false;
  }
  if (input.hasCoarsePointer) {
    return true;
  }
  const shortestSide = Math.min(input.viewportWidth, input.viewportHeight);
  if (input.maxTouchPoints > 0 && shortestSide > 0 && shortestSide <= 1024) {
    return true;
  }
  return false;
}

function readQueryMobile(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get('mobile');
  } catch {
    return null;
  }
}

function readInitialSnapshot(): DeviceModeSnapshot {
  if (typeof window === 'undefined') {
    return { isMobile: false, isPortrait: false, viewportWidth: 1280, viewportHeight: 720 };
  }
  const viewportWidth = window.innerWidth || 1280;
  const viewportHeight = window.innerHeight || 720;
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(any-pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches);
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const isMobile = detectMobileDevice({
    hasCoarsePointer,
    maxTouchPoints,
    viewportWidth,
    viewportHeight,
    queryMobile: readQueryMobile(),
  });
  return {
    isMobile,
    isPortrait: viewportHeight > viewportWidth,
    viewportWidth,
    viewportHeight,
  };
}

/**
 * Tracks live device mode (Desktop PC vs Mobile Touch) and screen orientation.
 * - Never activates mobile controls on PC mouse+keyboard devices.
 * - Automatically activates on phones/tablets or when a touch interaction occurs.
 * - Supports `?mobile=1` / `?mobile=0` URL overrides for preview & testing.
 */
export class DeviceModeManager {
  private snapshot: DeviceModeSnapshot;
  private listeners = new Set<(snap: DeviceModeSnapshot) => void>();
  private coarseQuery: MediaQueryList | null = null;
  private queryLock: 'mobile' | 'desktop' | null = null;
  private pointerOverride: boolean | null = null;

  constructor() {
    const qm = readQueryMobile();
    if (qm === '1' || qm === 'true') this.queryLock = 'mobile';
    else if (qm === '0' || qm === 'false') this.queryLock = 'desktop';

    this.snapshot = readInitialSnapshot();

    if (typeof window !== 'undefined') {
      if (typeof window.matchMedia === 'function') {
        this.coarseQuery = window.matchMedia('(pointer: coarse)');
        this.coarseQuery.addEventListener?.('change', this.recompute);
      }
      window.addEventListener('resize', this.recompute, { passive: true });
      window.addEventListener('orientationchange', this.recompute, { passive: true });
      window.addEventListener('pointerdown', this.onPointerDown, { passive: true, capture: true });
    }
  }

  public getSnapshot(): DeviceModeSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snap: DeviceModeSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.queryLock !== null) return;
    if (e.pointerType === 'touch') {
      if (this.pointerOverride !== true) {
        this.pointerOverride = true;
        this.recompute();
      }
    } else if (e.pointerType === 'mouse' && !this.coarseQuery?.matches) {
      if (this.pointerOverride !== false) {
        this.pointerOverride = false;
        this.recompute();
      }
    }
  };

  private recompute = (): void => {
    if (typeof window === 'undefined') return;
    const viewportWidth = window.innerWidth || 1280;
    const viewportHeight = window.innerHeight || 720;
    const isPortrait = viewportHeight > viewportWidth;

    let isMobile: boolean;
    if (this.queryLock === 'mobile') {
      isMobile = true;
    } else if (this.queryLock === 'desktop') {
      isMobile = false;
    } else if (this.pointerOverride !== null) {
      isMobile = this.pointerOverride;
    } else {
      isMobile = detectMobileDevice({
        hasCoarsePointer: Boolean(this.coarseQuery?.matches),
        maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
        viewportWidth,
        viewportHeight,
        queryMobile: null,
      });
    }

    if (
      isMobile !== this.snapshot.isMobile ||
      isPortrait !== this.snapshot.isPortrait ||
      viewportWidth !== this.snapshot.viewportWidth ||
      viewportHeight !== this.snapshot.viewportHeight
    ) {
      this.snapshot = { isMobile, isPortrait, viewportWidth, viewportHeight };
      for (const l of this.listeners) {
        l(this.snapshot);
      }
    }
  };

  public destroy(): void {
    if (typeof window !== 'undefined') {
      this.coarseQuery?.removeEventListener?.('change', this.recompute);
      window.removeEventListener('resize', this.recompute);
      window.removeEventListener('orientationchange', this.recompute);
      window.removeEventListener('pointerdown', this.onPointerDown, true);
    }
    this.listeners.clear();
  }
}

export function useDeviceMode(): DeviceModeSnapshot {
  const [snapshot, setSnapshot] = useState<DeviceModeSnapshot>(() => readInitialSnapshot());

  useEffect(() => {
    const manager = new DeviceModeManager();
    const unsub = manager.subscribe(setSnapshot);
    return () => {
      unsub();
      manager.destroy();
    };
  }, []);

  return snapshot;
}
