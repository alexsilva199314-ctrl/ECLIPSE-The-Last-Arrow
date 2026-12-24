import { clamp01 } from './CinematicCameraController';

export type EndingPhase =
  | 'sitting'
  | 'pullback'
  | 'world_reveal'
  | 'revelation_text'
  | 'title_card'
  | 'final_line'
  | 'complete';

export interface EndingBeat {
  lineIndex: number;
  start: number;
  end: number;
}

/**
 * Timed poetic revelation lines (indexes into t.ending.lines[0..3]):
 * 0: "THEY WERE NEVER YOUR ENEMIES."
 * 1: "THE GUARDIANS HELD THE SILENCE BACK."
 * 2: "EVERY SEAL YOU BROKE WAS A PROMISE KEPT."
 * 3: "AND YOU MADE THEM FORGET."
 */
export const ENDING_REVELATION_BEATS: readonly EndingBeat[] = [
  { lineIndex: 0, start: 10.5, end: 15.2 },
  { lineIndex: 1, start: 15.8, end: 20.5 },
  { lineIndex: 2, start: 21.1, end: 25.8 },
  { lineIndex: 3, start: 26.4, end: 30.8 },
];

export const ENDING_TITLE_START = 31.6;
export const ENDING_FINAL_LINE_START = 34.4;
export const ENDING_COMPLETE_TIME = 37.5;

export interface EndingSnapshot {
  elapsed: number;
  phase: EndingPhase;
  activeLineIndex: number | null;
  activeLineAlpha: number;
  titleAlpha: number;
  finalLineAlpha: number;
  darkVeilAlpha: number;
  actionsVisible: boolean;
  canSkipToFinale: boolean;
}

export function evaluateEndingSequence(elapsedSeconds: number): EndingSnapshot {
  const t = Math.max(0, elapsedSeconds);

  let phase: EndingPhase = 'sitting';
  if (t >= ENDING_COMPLETE_TIME) phase = 'complete';
  else if (t >= ENDING_FINAL_LINE_START) phase = 'final_line';
  else if (t >= ENDING_TITLE_START) phase = 'title_card';
  else if (t >= ENDING_REVELATION_BEATS[0].start) phase = 'revelation_text';
  else if (t >= 7.0) phase = 'world_reveal';
  else if (t >= 3.2) phase = 'pullback';

  let activeLineIndex: number | null = null;
  let activeLineAlpha = 0;

  for (const beat of ENDING_REVELATION_BEATS) {
    if (t >= beat.start && t <= beat.end) {
      activeLineIndex = beat.lineIndex;
      const fadeIn = clamp01((t - beat.start) / 1.15);
      const fadeOut = clamp01((beat.end - t) / 1.05);
      activeLineAlpha = Math.min(fadeIn, fadeOut);
      break;
    }
  }

  const titleAlpha = clamp01((t - ENDING_TITLE_START) / 2.2);
  const finalLineAlpha = clamp01((t - ENDING_FINAL_LINE_START) / 2.0);
  const darkVeilAlpha = clamp01((t - 29.0) / 4.2) * 0.72;
  const actionsVisible = t >= ENDING_COMPLETE_TIME;
  const canSkipToFinale = t >= 4.0 && t < ENDING_COMPLETE_TIME;

  return {
    elapsed: t,
    phase,
    activeLineIndex,
    activeLineAlpha,
    titleAlpha,
    finalLineAlpha,
    darkVeilAlpha,
    actionsVisible,
    canSkipToFinale,
  };
}

export class FinalEndingSequence {
  private elapsed = 0;
  private completedCallbackFired = false;

  public reset(): void {
    this.elapsed = 0;
    this.completedCallbackFired = false;
  }

  public advance(dt: number, onComplete?: () => void): EndingSnapshot {
    if (Number.isFinite(dt) && dt > 0) {
      this.elapsed += dt;
    }
    const snap = evaluateEndingSequence(this.elapsed);
    if (snap.actionsVisible && !this.completedCallbackFired) {
      this.completedCallbackFired = true;
      onComplete?.();
    }
    return snap;
  }

  public skipToFinale(onComplete?: () => void): EndingSnapshot {
    this.elapsed = Math.max(this.elapsed, ENDING_COMPLETE_TIME);
    const snap = evaluateEndingSequence(this.elapsed);
    if (!this.completedCallbackFired) {
      this.completedCallbackFired = true;
      onComplete?.();
    }
    return snap;
  }

  public getSnapshot(): EndingSnapshot {
    return evaluateEndingSequence(this.elapsed);
  }
}
