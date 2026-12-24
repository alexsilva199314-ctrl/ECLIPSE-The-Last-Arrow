import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMusicTrackKey } from '../audio/MusicManager';
import { COMPOSITIONS } from '../audio/Compositions';
import { ALL_LORE_IDS, LORE_DATABASE, isLoreEntryId } from './LoreDatabase';
import { MemorialSystem } from './MemorialSystem';
import { createDefaultNarrativeSave, NarrativeManager, parseNarrativeSave } from './NarrativeManager';
import { BOSS_ORDER } from './BossLoreSystem';

test('LoreDatabase exposes all 25 fragmented lore entries with valid metadata', () => {
  assert.equal(ALL_LORE_IDS.length, 25);
  for (const id of ALL_LORE_IDS) {
    assert.equal(isLoreEntryId(id), true);
    const meta = LORE_DATABASE[id];
    assert.equal(meta.id, id);
    if (meta.contradicts) {
      assert.equal(isLoreEntryId(meta.contradicts), true);
    }
  }
  assert.equal(isLoreEntryId('nonexistent_lore'), false);
});

test('MemorialSystem spawns, emerges, serializes, and locates nearby memorials', () => {
  const sys = new MemorialSystem();
  sys.spawnMemorial('guardian', 500, 300, 10, false);
  assert.equal(sys.getAll().length, 1);
  assert.equal(sys.getByBoss('guardian')?.emergeProgress, 0);
  assert.equal(sys.findNearestInteractable(505, 305, 42), null);

  sys.step(2.0);
  assert.ok((sys.getByBoss('guardian')?.emergeProgress ?? 0) >= 0.8);
  assert.equal(sys.findNearestInteractable(505, 305, 42)?.bossId, 'guardian');
  assert.equal(sys.findNearestInteractable(900, 900, 42), null);

  const serialized = sys.serialize();
  const rehydrated = new MemorialSystem();
  rehydrated.hydrate(serialized);
  assert.equal(rehydrated.getByBoss('guardian')?.emergeProgress, 1);
  assert.equal(rehydrated.getByBoss('guardian')?.x, 500);
});

test('NarrativeManager parses invalid storage safely and tracks 12-boss progression and world drain cleanly', () => {
  const fallback = parseNarrativeSave('{bad json');
  assert.deepEqual(fallback, createDefaultNarrativeSave());

  const mgr = new NarrativeManager(
    parseNarrativeSave(
      JSON.stringify({
        introSeen: true,
        discoveredLore: ['sanctuary_altar', 'tomb_statue', 'bad_id', 'temple_secret', 'throne_inscription'],
        defeatedBosses: ['guardian', 'matriarch', 'invalid'],
        memorialPositions: { guardian: { x: 100, y: 200 }, bad: { x: 0, y: 0 } },
        watchersSeen: ['p_1'],
        worldDrainCompleted: true,
      })
    )
  );
  assert.equal(mgr.introSeen, true);
  assert.deepEqual(mgr.getDiscoveredLore(), ['sanctuary_altar', 'tomb_statue', 'temple_secret', 'throne_inscription']);
  assert.deepEqual(mgr.getDefeatedBosses(), ['guardian', 'matriarch']);
  assert.deepEqual(mgr.getUnlockedPassages().sort(), ['earth_1_2', 'earth_2_3']);
  assert.equal(mgr.getMemorialPositions().guardian?.x, 100);
  assert.equal(mgr.hasSeenWatcher('p_1'), true);
  assert.equal(mgr.isWorldDrainCompleted(), true);
  assert.equal(mgr.hasSaveData(), true);

  const fresh = new NarrativeManager(createDefaultNarrativeSave());
  assert.equal(fresh.hasSaveData(), false);
  fresh.markRunStarted();
  assert.equal(fresh.hasSaveData(), true);
  fresh.updateRunStats(2, 45);
  assert.equal(fresh.getSavedDeaths(), 2);
  assert.equal(fresh.getSavedElapsedSeconds(), 45);
});

test('MusicManager resolves valid themes for exploration, all 12 bosses, throne silence, and true ending', () => {
  assert.equal(
    resolveMusicTrackKey({
      context: 'explore',
      biome: 'temple',
      bossId: null,
      bossPhase: 1,
      approachIntensity: 0,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    }),
    'explore_temple'
  );
  assert.equal(BOSS_ORDER.length, 12);
  for (const b of BOSS_ORDER) {
    const key = resolveMusicTrackKey({
      context: 'boss_combat',
      biome: 'sanctuary',
      bossId: b,
      bossPhase: 1,
      approachIntensity: 1,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    });
    assert.ok(COMPOSITIONS[key], `Missing composition ${key} for boss ${b}`);
  }
  assert.equal(
    resolveMusicTrackKey({
      context: 'boss_combat',
      biome: 'ashen',
      bossId: 'colossus',
      bossPhase: 2,
      approachIntensity: 1,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    }),
    'boss_colossus_p2'
  );
  assert.equal(
    resolveMusicTrackKey({
      context: 'throne_silence',
      biome: 'throne',
      bossId: null,
      bossPhase: 1,
      approachIntensity: 0,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    }),
    'throne_silence'
  );
  assert.equal(
    resolveMusicTrackKey({
      context: 'true_ending',
      biome: 'throne',
      bossId: null,
      bossPhase: 1,
      approachIntensity: 0,
      paused: false,
      muted: false,
      musicMuted: false,
      musicVolume: 0.8,
    }),
    'true_ending'
  );
});
