import type { BiomeId, SoundEvent } from './types';

/**
 * Clean SFX & delicate sporadic Ambience engine.
 * Completely removes the continuous white-noise wind hiss and persistent boss drone
 * so the real melodic soundtrack breathes cleanly in silence.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambEventTimer = 3.2;
  private lastStepSound = 0;

  public muted = false;
  public ambienceMuted = false;
  public sfxVolume = 1.0;
  public ambienceVolume = 0.65;

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Independent SFX bus
    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this.muted ? 0 : 0.4 * this.sfxVolume;
    sfxGain.connect(ctx.destination);
    this.sfxGain = sfxGain;

    // Independent subtle Ambience bus (NO continuous hiss!)
    const ambGain = ctx.createGain();
    ambGain.gain.value = this.muted || this.ambienceMuted ? 0 : 0.24 * this.ambienceVolume;
    ambGain.connect(ctx.destination);
    this.ambienceGain = ambGain;

    // Short reusable noise buffer strictly for crisp transient SFX (steps, rolls, impacts, arrow release)
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.4 * this.sfxVolume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setAmbienceVolume(volume: number): void {
    this.ambienceVolume = Math.max(0, Math.min(1, volume));
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(
        this.muted || this.ambienceMuted ? 0 : 0.24 * this.ambienceVolume,
        this.ctx.currentTime,
        0.06
      );
    }
  }

  public setAmbienceMuted(muted: boolean): void {
    this.ambienceMuted = muted;
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(
        this.muted || muted ? 0 : 0.24 * this.ambienceVolume,
        this.ctx.currentTime,
        0.06
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const now = this.ctx?.currentTime ?? 0;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : 0.4 * this.sfxVolume, now, 0.04);
    }
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(
        muted || this.ambienceMuted ? 0 : 0.24 * this.ambienceVolume,
        now,
        0.06
      );
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Subtle, sporadic, pleasant environmental accents ONLY (no constant noise bed!).
   */
  public updateAmbience(dt: number, biome: BiomeId, inBossFight: boolean, paused: boolean): void {
    if (!this.ctx || !this.ambienceGain) return;
    if (paused || this.muted || this.ambienceMuted || inBossFight || this.ambienceVolume <= 0.01) {
      return;
    }

    this.ambEventTimer -= dt;
    if (this.ambEventTimer > 0) return;

    if (biome === 'cavern' || biome === 'temple') {
      // Soft distant crystalline water droplet
      this.ambEventTimer = 3.6 + Math.random() * 4.4;
      const base = 740 + Math.random() * 420;
      this.playToneOn(this.ambienceGain, base, base * 1.48, 0.12, 0.16, 'sine');
    } else if (biome === 'forest') {
      // Delicate high wind-chime / songbird interval
      this.ambEventTimer = 4.8 + Math.random() * 5.2;
      const notes = [659.25, 783.99, 880, 987.77];
      const f = notes[Math.floor(Math.random() * notes.length)];
      this.playToneOn(this.ambienceGain, f, f, 0.9, 0.08, 'sine');
    } else if (biome === 'ashen') {
      // Soft distant ember crackle tone (brief & warm, never static hiss)
      this.ambEventTimer = 4.2 + Math.random() * 4.8;
      this.playToneOn(this.ambienceGain, 220 + Math.random() * 80, 140, 0.18, 0.05, 'triangle');
    } else {
      // Sanctuary: rare gentle resonant bell harmonic
      this.ambEventTimer = 6.0 + Math.random() * 5.5;
      const f = Math.random() > 0.5 ? 523.25 : 659.25;
      this.playToneOn(this.ambienceGain, f, f, 1.4, 0.06, 'sine');
    }
  }

  public playEvents(events: SoundEvent[]): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.005) {
      events.length = 0;
      return;
    }
    const now = this.ctx.currentTime;
    while (events.length > 0) {
      const ev = events.shift()!;
      const p = 0.94 + Math.random() * 0.12;
      switch (ev.type) {
        case 'step_stone':
          if (now - this.lastStepSound < 0.09) break;
          this.lastStepSound = now;
          this.playNoise(0.04, 460 * p, 0.06);
          break;
        case 'step_forest':
          if (now - this.lastStepSound < 0.09) break;
          this.lastStepSound = now;
          this.playNoise(0.045, 760 * p, 0.04);
          break;
        case 'step_water':
          if (now - this.lastStepSound < 0.09) break;
          this.lastStepSound = now;
          this.playNoise(0.06, 620 * p, 0.065);
          break;
        case 'step_ash':
          if (now - this.lastStepSound < 0.09) break;
          this.lastStepSound = now;
          this.playNoise(0.05, 340 * p, 0.055);
          break;
        case 'roll':
          this.playNoise(0.18, 480 * p, 0.14);
          this.playTone(185 * p, 92, 0.15, 0.065, 'triangle');
          break;
        case 'bow_draw':
          this.playTone(196 * p, 293.66 * p, 0.14, 0.055, 'triangle');
          break;
        case 'bow_shoot':
          this.playNoise(0.09, 1300 * p, 0.16);
          this.playTone(520 * p, 140, 0.15, 0.15, 'triangle');
          break;
        case 'arrow_stick':
          this.playNoise(0.08, 580 * p, 0.18);
          this.playTone(210 * p, 95, 0.08, 0.12, 'triangle');
          break;
        case 'arrow_deflect':
          this.playTone(1240 * p, 640, 0.18, 0.14, 'triangle');
          this.playNoise(0.06, 2000, 0.1);
          break;
        case 'arrow_recall':
          this.playTone(293.66 * p, 587.33 * p, 0.24, 0.11, 'sine');
          break;
        case 'arrow_catch':
          this.playTone(493.88 * p, 783.99 * p, 0.11, 0.11, 'triangle');
          break;
        case 'boss_roar':
          this.playTone(120 * p, 48, 0.65, 0.22, 'sawtooth', 320);
          this.playNoise(0.5, 260, 0.16);
          break;
        case 'boss_slam':
          this.playTone(140 * p, 42, 0.34, 0.28, 'sine');
          this.playNoise(0.22, 220, 0.24);
          break;
        case 'boss_charge':
          this.playNoise(0.24, 720, 0.15);
          this.playTone(210, 98, 0.28, 0.14, 'triangle');
          break;
        case 'boss_hit':
          this.playTone(880, 220, 0.42, 0.26, 'triangle');
          this.playTone(1318.5, 659.25, 0.34, 0.18, 'sine');
          this.playNoise(0.18, 1400, 0.16);
          break;
        case 'boss_die':
          this.playTone(174.61, 43.65, 1.25, 0.28, 'sawtooth', 420);
          this.playNoise(0.65, 360, 0.18);
          break;
        case 'player_die':
          this.playTone(246.94, 58, 0.62, 0.24, 'triangle');
          this.playNoise(0.3, 300, 0.18);
          break;
        case 'lore_chime':
          this.playTone(587.33, 587.33, 0.9, 0.11, 'sine');
          this.playTone(880.0, 880.0, 1.15, 0.08, 'sine');
          break;
        case 'seal_ignite':
          this.playTone(392, 784, 0.85, 0.17, 'sine');
          break;
        case 'water_eruption':
          this.playNoise(0.34, 680, 0.2);
          this.playTone(165, 68, 0.32, 0.16, 'sine');
          break;
        case 'fire_whoosh':
          this.playNoise(0.28, 860, 0.16);
          break;
        case 'sword_swing':
          this.playNoise(0.2, 580, 0.2);
          this.playTone(260, 92, 0.22, 0.16, 'triangle');
          break;
        case 'gate_close':
          this.playTone(98, 42, 0.42, 0.24, 'triangle');
          this.playNoise(0.26, 200, 0.16);
          break;
        case 'victory_chord':
          this.playTone(293.66, 293.66, 1.8, 0.12, 'sine');
          this.playTone(369.99, 369.99, 1.8, 0.09, 'sine');
          this.playTone(440.0, 440.0, 2.0, 0.09, 'sine');
          this.playTone(587.33, 587.33, 2.3, 0.07, 'triangle');
          break;
        case 'whisper_echo':
          this.playTone(587.33, 440, 0.95, 0.055, 'sine');
          this.playTone(293.66, 261.63, 1.2, 0.045, 'triangle');
          break;
        case 'memorial_chime':
          this.playTone(329.63, 329.63, 1.9, 0.11, 'sine');
          this.playTone(261.63, 261.63, 2.2, 0.09, 'sine');
          this.playTone(220.0, 220.0, 2.5, 0.08, 'triangle');
          break;
        case 'passage_unlock':
          this.playTone(84, 52, 1.35, 0.24, 'triangle');
          this.playNoise(0.85, 220, 0.18);
          this.playTone(440, 587.33, 1.1, 0.11, 'sine');
          break;
        case 'throne_sit':
          this.playTone(220, 146.83, 2.2, 0.14, 'sine');
          this.playTone(110, 110, 2.6, 0.1, 'triangle');
          break;
        case 'bow_full_charge':
          this.playTone(880 * p, 1174.66 * p, 0.12, 0.08, 'sine');
          this.playTone(1760 * p, 1760 * p, 0.16, 0.045, 'triangle');
          break;
        case 'bell_ring': {
          const lift = ev.intensity && ev.intensity > 0.9 ? 1.18 : 1.0;
          const base = 523.25 * lift * (0.98 + Math.random() * 0.04);
          this.playTone(base, base * 0.996, 1.05, 0.14, 'sine');
          this.playTone(base * 1.5, base * 1.495, 0.85, 0.075, 'sine');
          this.playTone(base * 2.756, base * 2.75, 0.42, 0.038, 'triangle');
          break;
        }
        case 'boss_recall_hit':
          // Dramatic golden harmonic snap + resonant bell fifth for a Recall Weak-Point strike
          this.playTone(1046.5, 523.25, 0.48, 0.25, 'triangle');
          this.playTone(1567.98, 1174.66, 0.56, 0.2, 'sine');
          this.playTone(2093.0, 2093.0, 0.42, 0.11, 'sine');
          this.playNoise(0.22, 1850, 0.18);
          break;
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    filterHz?: number
  ): void {
    if (!this.sfxGain) return;
    this.playToneOn(this.sfxGain, freqStart, freqEnd, duration, volume, type, filterHz);
  }

  private playToneOn(
    target: AudioNode,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    filterHz?: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + Math.min(0.025, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    if (filterHz) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = filterHz;
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(target);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playNoise(duration: number, filterFreq: number, volume: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }
}
