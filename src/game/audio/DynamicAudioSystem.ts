import { AudioEngine } from '../audio';
import type { BiomeId, BossId, SoundEvent } from '../types';
import { MusicManager, type MusicContext } from './MusicManager';

export interface DynamicAudioFrame {
  dt: number;
  context: MusicContext;
  biome: BiomeId;
  bossId: BossId | null;
  bossPhase: number;
  approachIntensity: number;
  paused: boolean;
}

export interface AudioMixerSettings {
  masterMuted: boolean;
  musicMuted: boolean;
  ambienceMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
}

const STORAGE_KEY = 'eclipse_audio_mixer_v1';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

export function loadAudioMixerSettings(): AudioMixerSettings {
  const defaults: AudioMixerSettings = {
    masterMuted: false,
    musicMuted: false,
    ambienceMuted: false,
    musicVolume: 0.8,
    sfxVolume: 0.9,
    ambienceVolume: 0.65,
  };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioMixerSettings>;
    return {
      masterMuted: Boolean(parsed.masterMuted),
      musicMuted: Boolean(parsed.musicMuted),
      ambienceMuted: Boolean(parsed.ambienceMuted),
      musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : defaults.musicVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : defaults.sfxVolume,
      ambienceVolume:
        typeof parsed.ambienceVolume === 'number' ? clamp01(parsed.ambienceVolume) : defaults.ambienceVolume,
    };
  } catch {
    return defaults;
  }
}

/**
 * Coordinates three completely independent audio buses over one shared AudioContext:
 *  - Music (real melodic dark-fantasy soundtrack)
 *  - SFX (combat, movement, bow, impacts, UI chimes)
 *  - Ambience (subtle sporadic tonal atmosphere — zero continuous noise!)
 */
export class DynamicAudioSystem {
  public readonly sfx: AudioEngine;
  public readonly music: MusicManager;

  public masterMuted: boolean;
  public musicMuted: boolean;
  public ambienceMuted: boolean;
  public musicVolume: number;
  public sfxVolume: number;
  public ambienceVolume: number;
  private narrationSpeaking = false;

  constructor() {
    const saved = loadAudioMixerSettings();
    this.masterMuted = saved.masterMuted;
    this.musicMuted = saved.musicMuted;
    this.ambienceMuted = saved.ambienceMuted;
    this.musicVolume = saved.musicVolume;
    this.sfxVolume = saved.sfxVolume;
    this.ambienceVolume = saved.ambienceVolume;

    this.sfx = new AudioEngine();
    this.sfx.setSfxVolume(this.sfxVolume);
    this.sfx.setAmbienceVolume(this.ambienceVolume);
    this.sfx.setAmbienceMuted(this.ambienceMuted);
    this.sfx.setMuted(this.masterMuted);

    this.music = new MusicManager();
  }

  public setNarrationSpeaking(active: boolean): void {
    this.narrationSpeaking = active;
  }

  private persist(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const data: AudioMixerSettings = {
        masterMuted: this.masterMuted,
        musicMuted: this.musicMuted,
        ambienceMuted: this.ambienceMuted,
        musicVolume: this.musicVolume,
        sfxVolume: this.sfxVolume,
        ambienceVolume: this.ambienceVolume,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }

  public getSettings(): AudioMixerSettings {
    return {
      masterMuted: this.masterMuted,
      musicMuted: this.musicMuted,
      ambienceMuted: this.ambienceMuted,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      ambienceVolume: this.ambienceVolume,
    };
  }

  public unlock(): void {
    this.sfx.unlock();
    const ctx = this.sfx.getContext();
    if (ctx) {
      this.music.attachContext(ctx);
    }
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    this.sfx.setMuted(muted);
    this.persist();
  }

  public toggleMasterMute(): boolean {
    this.setMasterMuted(!this.masterMuted);
    return this.masterMuted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    this.persist();
    return this.musicMuted;
  }

  public toggleAmbienceMute(): boolean {
    this.ambienceMuted = !this.ambienceMuted;
    this.sfx.setAmbienceMuted(this.ambienceMuted);
    this.persist();
    return this.ambienceMuted;
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = clamp01(vol);
    if (this.musicVolume > 0 && this.musicMuted) this.musicMuted = false;
    this.persist();
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = clamp01(vol);
    this.sfx.setSfxVolume(this.sfxVolume);
    this.persist();
  }

  public setAmbienceVolume(vol: number): void {
    this.ambienceVolume = clamp01(vol);
    if (this.ambienceVolume > 0 && this.ambienceMuted) {
      this.ambienceMuted = false;
      this.sfx.setAmbienceMuted(false);
    }
    this.sfx.setAmbienceVolume(this.ambienceVolume);
    this.persist();
  }

  public playEvents(events: SoundEvent[]): void {
    this.sfx.playEvents(events);
  }

  public update(frame: DynamicAudioFrame): void {
    const inBossFight = frame.context === 'boss_combat';
    this.sfx.updateAmbience(
      frame.dt,
      frame.biome,
      inBossFight,
      frame.paused || frame.context === 'intro'
    );
    this.music.update(frame.dt, {
      context: frame.context,
      biome: frame.biome,
      bossId: frame.bossId,
      bossPhase: frame.bossPhase,
      approachIntensity: frame.approachIntensity,
      paused: frame.paused,
      muted: this.masterMuted,
      musicMuted: this.musicMuted,
      musicVolume: this.musicVolume,
      narrationDucking: this.narrationSpeaking ? 0.42 : 1,
    });
  }

  public destroy(): void {
    this.music.destroy();
    this.sfx.setMuted(true);
  }
}
