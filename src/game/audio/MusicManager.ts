import type { BiomeId, BossId } from '../types';
import { COMPOSITIONS, type Composition, type InstrumentStyle } from './Compositions';
import { MusicInstruments } from './Instruments';

export type MusicContext =
  | 'intro'
  | 'menu'
  | 'explore'
  | 'approach'
  | 'boss_intro'
  | 'boss_combat'
  | 'death'
  | 'memorial'
  | 'lore'
  | 'victory'
  | 'throne_silence'
  | 'true_ending';

export interface MusicStateInput {
  context: MusicContext;
  biome: BiomeId;
  bossId: BossId | null;
  bossPhase: number;
  approachIntensity: number; // 0..1 proximity to undefeated boss arena
  paused: boolean;
  muted: boolean;
  musicMuted: boolean;
  musicVolume: number; // 0..1
  /** Optional 0..1 multiplier applied when cinematic voice narration is speaking */
  narrationDucking?: number;
}

export function resolveMusicTrackKey(input: MusicStateInput): string {
  if (input.context === 'boss_combat' && input.bossId) {
    switch (input.bossId) {
      case 'guardian':
        return 'boss_guardian';
      case 'matriarch':
        return 'boss_earth_t2';
      case 'worldroot':
        return 'boss_earth_t3';
      case 'stag':
        return 'boss_stag';
      case 'choir':
        return 'boss_nature_t2';
      case 'saint':
        return 'boss_nature_t3';
      case 'king':
        return 'boss_king';
      case 'leviathan':
        return 'boss_water_t2';
      case 'tide':
        return 'boss_water_t3';
      case 'colossus':
        return input.bossPhase >= 2 ? 'boss_colossus_p2' : 'boss_colossus';
      case 'oracle':
        return 'boss_fire_t2';
      case 'furnace':
        return 'boss_fire_t3';
    }
  }
  if (input.context === 'explore' || input.context === 'lore') {
    return `explore_${input.biome}`;
  }
  return input.context;
}

/**
 * Melodic dark-fantasy music manager powered by authored compositions & clean Web Audio instruments.
 * Zero continuous static drones, zero overlapping tracks, smooth crossfades & breathing rests.
 */
export class MusicManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private instruments: MusicInstruments | null = null;

  private activeTrack = '';
  private stepIndex = 0;
  private stepTimer = 0;
  private fadeTarget = 0;
  private trackSwitchDelay = 0;
  private finishedOneShot = false;

  public attachContext(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;

    const musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(ctx.destination);
    this.musicGain = musicGain;

    this.instruments = new MusicInstruments(ctx, musicGain);
  }

  public getActiveTrack(): string {
    return this.activeTrack;
  }

  public update(dt: number, input: MusicStateInput): void {
    if (!this.ctx || !this.musicGain || !this.instruments) return;

    const now = this.ctx.currentTime;
    const trackKey = resolveMusicTrackKey(input);
    const shouldSilence = input.muted || input.musicMuted || input.musicVolume <= 0.001;

    // Track switch: gracefully fade down before starting the new composition cleanly
    if (trackKey !== this.activeTrack) {
      this.activeTrack = trackKey;
      this.stepIndex = 0;
      this.finishedOneShot = false;
      this.stepTimer = 0.25;
      // Short dip creates a musical breath between compositions instead of clashing chords
      this.trackSwitchDelay = 0.16;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), now);
      this.musicGain.gain.setTargetAtTime(0.001, now, 0.12);
      this.fadeTarget = 0.001;
    }

    if (this.trackSwitchDelay > 0) {
      this.trackSwitchDelay -= dt;
      return;
    }

    // Balanced target loudness per context (gentle & pleasant under gameplay)
    const baseLevel =
      input.context === 'boss_combat'
        ? 0.56
        : input.context === 'approach'
          ? 0.34 + input.approachIntensity * 0.22
          : input.context === 'memorial'
            ? 0.52
            : input.context === 'intro'
              ? 0.5
              : input.context === 'menu'
                ? 0.48
                : input.context === 'lore'
                  ? 0.34
                  : input.context === 'victory'
                    ? 0.54
                    : input.context === 'death'
                      ? 0.42
                      : 0.44;

    const duckFactor =
      typeof input.narrationDucking === 'number'
        ? Math.max(0.15, Math.min(1, input.narrationDucking))
        : 1;
    const targetGain = shouldSilence
      ? 0
      : (input.paused ? baseLevel * 0.28 : baseLevel) * input.musicVolume * duckFactor;

    if (Math.abs(targetGain - this.fadeTarget) > 0.002) {
      this.fadeTarget = targetGain;
      this.musicGain.gain.setTargetAtTime(targetGain, now, shouldSilence ? 0.06 : 0.28);
    }

    if (shouldSilence || input.paused || this.finishedOneShot) return;

    this.stepTimer -= dt;
    if (this.stepTimer > 0) return;

    const comp: Composition = COMPOSITIONS[trackKey] ?? COMPOSITIONS.explore_sanctuary;
    const step = comp.steps[this.stepIndex];
    const beatDur = 60 / comp.bpm;
    const stepDur = beatDur / comp.stepsPerBeat;

    if (step) {
      this.playStep(comp, step, beatDur, stepDur, input.approachIntensity);
    }

    this.stepIndex++;
    if (this.stepIndex >= comp.steps.length) {
      if (comp.oneShot) {
        this.finishedOneShot = true;
        return;
      }
      this.stepIndex = 0;
      const restBeats = comp.loopPauseBeats ?? 0;
      this.stepTimer = stepDur + restBeats * beatDur;
    } else {
      this.stepTimer = stepDur;
    }
  }

  private playStep(
    comp: Composition,
    step: Composition['steps'][number],
    beatDur: number,
    stepDur: number,
    approachIntensity: number
  ): void {
    const inst = this.instruments;
    if (!inst) return;
    const vel = step.vel ?? 0.8;
    const isApproach = comp.id === 'approach';
    const layerScale = isApproach ? 0.45 + approachIntensity * 0.55 : 1.0;

    // 1. Bowed string harmony chord (only when voiced, swells & releases cleanly)
    if (step.chord && step.chord.length > 0) {
      const chordDur = comp.chordBeats * beatDur * 1.08;
      inst.playStringsChord(step.chord, chordDur, 0.72 * vel * layerScale, comp.stringCutoff);
    }

    // 2. Grounded cello / bass foundation
    if (typeof step.bass === 'number') {
      inst.playCello(step.bass, beatDur * (comp.stepsPerBeat > 1 ? 1.35 : 2.1), 0.7 * vel * layerScale);
    }

    // 3. Arpeggio / counter-melody texture
    if (typeof step.arp === 'number') {
      const arpDur = stepDur * 2.1;
      const arpVel = (isApproach ? 0.42 + approachIntensity * 0.35 : 0.6) * vel;
      this.triggerNote(comp.arpInstrument, step.arp, arpDur, arpVel);
    }

    // 4. Primary lyrical melody (with expressive silence on null steps)
    if (typeof step.melody === 'number') {
      const leadDur = comp.stepsPerBeat > 1 ? stepDur * 2.4 : beatDur * 2.15;
      const leadVel = (isApproach ? 0.35 + approachIntensity * 0.55 : 0.9) * vel;
      this.triggerNote(comp.leadInstrument, step.melody, leadDur, leadVel);
    }

    // 5. Tasteful cinematic percussion (tuned timpani & warm frame drum)
    if (typeof step.timpani === 'number') {
      inst.playTimpani(step.timpani, (isApproach ? 0.35 + approachIntensity * 0.5 : 0.78) * vel);
    }
    if (typeof step.drum === 'number' && step.drum > 0) {
      inst.playFrameDrum(step.drum * layerScale);
    }
  }

  private triggerNote(style: InstrumentStyle, midi: number, dur: number, vel: number): void {
    const inst = this.instruments;
    if (!inst) return;
    switch (style) {
      case 'piano':
        inst.playPiano(midi, dur, vel);
        break;
      case 'flute':
        inst.playFlute(midi, dur, vel);
        break;
      case 'harp':
        inst.playHarp(midi, dur, vel);
        break;
      case 'cello':
        inst.playCello(midi, dur, vel);
        break;
      case 'strings':
        inst.playStringsChord([midi], Math.max(0.95, dur), vel * 0.9, 980);
        break;
    }
  }

  public destroy(): void {
    this.instruments?.destroy();
    this.instruments = null;
    try {
      this.musicGain?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.musicGain = null;
    this.ctx = null;
  }
}
