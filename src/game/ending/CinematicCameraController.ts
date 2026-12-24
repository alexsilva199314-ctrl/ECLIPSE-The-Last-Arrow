export interface CinematicCameraPose {
  /** 1.0 = intimate close-up on the seated protagonist & Ancient Throne; 0.18 = vast dead world overview */
  zoom: number;
  /** Normalized vertical pan offset (0 = centered on throne, -1 = elevated looking across the dead horizon) */
  panY: number;
  /** 0..1 progress of revealing the four dead elemental realms around the sanctum */
  worldReveal: number;
  /** 0..1 progress of the darkening eclipse overhead */
  eclipseDim: number;
  /** 0..1 intensity of ash & silent wind drift */
  ashDrift: number;
}

export const ENDING_TOTAL_DURATION = 40.0;

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Pure camera controller for the True Ending pullback.
 * Begins tight on the lone warrior seated upon the Ancient Throne,
 * holds in complete stillness, then pulls back across the sanctum and
 * all four silent, dead elemental realms.
 */
export function evaluateCinematicCamera(elapsedSeconds: number): CinematicCameraPose {
  const t = Math.max(0, elapsedSeconds);

  // Hold close on the seated warrior for 3.2s before starting the slow zoom out
  const pullbackT = smootherstep(3.2, 26.0, t);
  // Exponential-feeling zoom interpolation so perceived pullback speed stays majestic and steady
  const startZoom = 1.0;
  const endZoom = 0.18;
  const zoom = startZoom * Math.pow(endZoom / startZoom, pullbackT);

  const panY = -smootherstep(5.5, 25.0, t) * 0.42;
  const worldReveal = smootherstep(7.0, 21.5, t);
  const eclipseDim = smootherstep(18.0, 36.0, t);
  const ashDrift = 0.25 + smootherstep(4.0, 18.0, t) * 0.75;

  return {
    zoom,
    panY,
    worldReveal,
    eclipseDim,
    ashDrift,
  };
}

export class CinematicCameraController {
  private elapsed = 0;

  public reset(): void {
    this.elapsed = 0;
  }

  public advance(dt: number): CinematicCameraPose {
    if (Number.isFinite(dt) && dt > 0) {
      this.elapsed += dt;
    }
    return this.getPose();
  }

  public setTime(seconds: number): CinematicCameraPose {
    this.elapsed = Math.max(0, seconds);
    return this.getPose();
  }

  public getTime(): number {
    return this.elapsed;
  }

  public getPose(): CinematicCameraPose {
    return evaluateCinematicCamera(this.elapsed);
  }
}
