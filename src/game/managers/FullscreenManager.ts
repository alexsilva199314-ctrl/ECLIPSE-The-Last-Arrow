interface VendorDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface VendorElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export type FullscreenListener = (isFullscreen: boolean) => void;

export class FullscreenManager {
  private targetGetter: () => HTMLElement;
  private listeners = new Set<FullscreenListener>();
  private boundHandleChange: () => void;
  private currentState = false;
  private attached = false;

  constructor(targetGetter: () => HTMLElement = () => document.documentElement) {
    this.targetGetter = targetGetter;
    this.boundHandleChange = this.handleChange;
    this.currentState = this.readIsFullscreen();
  }

  public get isSupported(): boolean {
    if (typeof document === 'undefined') return false;
    const doc = document as VendorDocument;
    const root = this.targetGetter() as VendorElement;
    const canRequest =
      typeof root.requestFullscreen === 'function' ||
      typeof root.webkitRequestFullscreen === 'function';
    const flag = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true;
    return Boolean(canRequest && flag);
  }

  public get isFullscreen(): boolean {
    return this.currentState;
  }

  private readIsFullscreen(): boolean {
    if (typeof document === 'undefined') return false;
    const doc = document as VendorDocument;
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  }

  private handleChange = (): void => {
    const next = this.readIsFullscreen();
    if (next === this.currentState) return;
    this.currentState = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  };

  public attach(): void {
    if (this.attached || typeof document === 'undefined') return;
    this.attached = true;
    document.addEventListener('fullscreenchange', this.boundHandleChange);
    document.addEventListener('webkitfullscreenchange', this.boundHandleChange);
    this.currentState = this.readIsFullscreen();
  }

  public subscribe(listener: FullscreenListener): () => void {
    this.attach();
    this.listeners.add(listener);
    listener(this.currentState);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async toggle(): Promise<boolean> {
    if (!this.isSupported || typeof document === 'undefined') return false;
    const doc = document as VendorDocument;
    try {
      if (this.readIsFullscreen()) {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } else {
        const target = this.targetGetter() as VendorElement;
        if (typeof target.requestFullscreen === 'function') {
          await target.requestFullscreen();
        } else if (typeof target.webkitRequestFullscreen === 'function') {
          await target.webkitRequestFullscreen();
        }
      }
    } catch {
      // Gracefully ignore rejected fullscreen promises (e.g., restricted iframe or missing gesture)
    }
    this.handleChange();
    return this.currentState;
  }

  public destroy(): void {
    if (this.attached && typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this.boundHandleChange);
      document.removeEventListener('webkitfullscreenchange', this.boundHandleChange);
      this.attached = false;
    }
    this.listeners.clear();
  }
}
