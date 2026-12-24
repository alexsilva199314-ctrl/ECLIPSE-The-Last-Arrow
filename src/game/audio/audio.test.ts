import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPOSITIONS, midiToHz } from './Compositions';
import { resolveMusicTrackKey } from './MusicManager';
import { DynamicAudioSystem, loadAudioMixerSettings } from './DynamicAudioSystem';
import { ALL_BOSS_IDS } from '../progression/ElementalProgressionManager';
import type { BiomeId } from '../types';

test('all game contexts, 6 biomes, and 12 bosses resolve to authored musical compositions', () => {
  const biomes: BiomeId[] = ['sanctuary', 'temple', 'forest', 'cavern', 'ashen', 'throne'];

  const staticContexts = [
    'menu',
    'intro',
    'approach',
    'boss_intro',
    'memorial',
    'death',
    'victory',
    'throne_silence',
    'true_ending',
  ] as const;

  for (const context of staticContexts) {
    const key = resolveMusicTrackKey({
      context,
      biome: 'sanctuary',
      bossId: null,
      bossPhase: 1,
      approachIntensity: 0.5,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    });
    assert.ok(COMPOSITIONS[key], `Missing composition for context ${context} -> ${key}`);
  }

  for (const biome of biomes) {
    const key = resolveMusicTrackKey({
      context: 'explore',
      biome,
      bossId: null,
      bossPhase: 1,
      approachIntensity: 0,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    });
    assert.ok(COMPOSITIONS[key], `Missing explore composition for biome ${biome} -> ${key}`);
  }

  for (const bossId of ALL_BOSS_IDS) {
    const key = resolveMusicTrackKey({
      context: 'boss_combat',
      biome: 'temple',
      bossId,
      bossPhase: 1,
      approachIntensity: 1,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    });
    assert.ok(COMPOSITIONS[key], `Missing boss composition for ${bossId} -> ${key}`);
  }

  const p2Key = resolveMusicTrackKey({
    context: 'boss_combat',
    biome: 'ashen',
    bossId: 'colossus',
    bossPhase: 2,
    approachIntensity: 1,
    paused: false,
    muted: false,
    musicMuted: false,
    musicVolume: 0.8,
  });
  assert.equal(p2Key, 'boss_colossus_p2');
  assert.ok(COMPOSITIONS.boss_colossus_p2.bpm > COMPOSITIONS.boss_colossus.bpm);
});

test('every composition has valid harmony, recognizable melody notes, breathing rests, and sane MIDI pitches', () => {
  const keys = Object.keys(COMPOSITIONS);
  assert.ok(keys.length >= 25);

  for (const id of keys) {
    const comp = COMPOSITIONS[id];
    assert.ok(comp.bpm >= 45 && comp.bpm <= 150, `${id} BPM out of musical range: ${comp.bpm}`);
    assert.ok(comp.steps.length >= 8, `${id} should be a multi-bar composition`);

    let chordCount = 0;
    let melodyCount = 0;
    for (const step of comp.steps) {
      if (step.chord && step.chord.length > 0) {
        chordCount++;
        assert.ok(step.chord.length >= 2, `${id} chords should have rich harmonic voicings`);
        for (const m of step.chord) {
          const hz = midiToHz(m);
          assert.ok(hz >= 45 && hz <= 1200, `${id} chord note out of range: ${m} (${hz} Hz)`);
        }
      }
      if (typeof step.melody === 'number') {
        melodyCount++;
        const hz = midiToHz(step.melody);
        assert.ok(hz >= 160 && hz <= 1200, `${id} melody note out of range: ${step.melody} (${hz} Hz)`);
      }
    }

    if (id === 'throne_silence') {
      assert.ok(melodyCount >= 2, 'throne_silence should contain sparse haunting notes');
      assert.ok((comp.loopPauseBeats ?? 0) >= 6, 'throne_silence should emphasize silence');
    } else {
      assert.ok(chordCount >= 2, `${id} should feature a real chord progression`);
      assert.ok(melodyCount >= 4, `${id} should feature a recognizable melodic phrase`);
    }
  }

  assert.ok((COMPOSITIONS.menu.loopPauseBeats ?? 0) >= 1);
  assert.ok((COMPOSITIONS.memorial.loopPauseBeats ?? 0) >= 1);
  assert.ok((COMPOSITIONS.true_ending.loopPauseBeats ?? 0) >= 1);
  assert.equal(COMPOSITIONS.death.oneShot, true);
});

test('DynamicAudioSystem manages Music, SFX, and Ambience channels independently with clamping', () => {
  const defaults = loadAudioMixerSettings();
  assert.ok(defaults.musicVolume >= 0 && defaults.musicVolume <= 1);
  assert.ok(defaults.sfxVolume >= 0 && defaults.sfxVolume <= 1);
  assert.ok(defaults.ambienceVolume >= 0 && defaults.ambienceVolume <= 1);

  const audio = new DynamicAudioSystem();
  audio.setMusicVolume(1.7);
  audio.setSfxVolume(-0.4);
  audio.setAmbienceVolume(0.45);
  assert.equal(audio.musicVolume, 1);
  assert.equal(audio.sfxVolume, 0);
  assert.equal(audio.ambienceVolume, 0.45);

  audio.toggleMusicMute();
  assert.equal(audio.musicMuted, true);
  assert.equal(audio.ambienceMuted, false);
  assert.equal(audio.masterMuted, false);

  audio.toggleAmbienceMute();
  assert.equal(audio.ambienceMuted, true);
  assert.equal(audio.masterMuted, false);

  audio.setAmbienceVolume(0.8);
  assert.equal(audio.ambienceMuted, false);
  assert.equal(audio.musicMuted, true);

  audio.destroy();
});


