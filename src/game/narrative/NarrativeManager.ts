import {
  ALL_BOSS_IDS,
  computeUnlockedPassages,
} from '../progression/ElementalProgressionManager';
import type { BossId, PassageId, Vec2 } from '../types';
import { isLoreEntryId } from './LoreDatabase';

export interface NarrativeSaveData {
  version: 2;
  hasActiveSave: boolean;
  introSeen: boolean;
  discoveredLore: string[];
  defeatedBosses: BossId[];
  unlockedPassages: PassageId[];
  memorialPositions: Partial<Record<BossId, Vec2>>;
  watchersSeen: string[];
  worldDrainCompleted: boolean;
  endingCompleted: boolean;
  deaths: number;
  elapsedSeconds: number;
  immortalUsedInRun: boolean;
}

export const NARRATIVE_STORAGE_KEY = 'eclipse_narrative_v2';
export const POST_GAME_UNLOCKS_STORAGE_KEY = 'eclipse_post_game_unlocks_v1';
const LEGACY_NARRATIVE_STORAGE_KEY = 'eclipse_narrative_v1';

const VALID_BOSS_SET = new Set<string>(ALL_BOSS_IDS);

export function createDefaultNarrativeSave(): NarrativeSaveData {
  return {
    version: 2,
    hasActiveSave: false,
    introSeen: false,
    discoveredLore: [],
    defeatedBosses: [],
    unlockedPassages: [],
    memorialPositions: {},
    watchersSeen: [],
    worldDrainCompleted: false,
    endingCompleted: false,
    deaths: 0,
    elapsedSeconds: 0,
    immortalUsedInRun: false,
  };
}

export function parseNarrativeSave(raw: string | null): NarrativeSaveData {
  if (!raw) return createDefaultNarrativeSave();
  try {
    const parsed = JSON.parse(raw) as Partial<NarrativeSaveData>;
    const lore = Array.isArray(parsed.discoveredLore)
      ? Array.from(new Set(parsed.discoveredLore.filter((id): id is string => typeof id === 'string' && isLoreEntryId(id))))
      : [];
    const bosses = Array.isArray(parsed.defeatedBosses)
      ? Array.from(
          new Set(
            parsed.defeatedBosses.filter(
              (id): id is BossId => typeof id === 'string' && VALID_BOSS_SET.has(id)
            )
          )
        )
      : [];
    const watchers = Array.isArray(parsed.watchersSeen)
      ? Array.from(new Set(parsed.watchersSeen.filter((id): id is string => typeof id === 'string')))
      : [];
    const memorials: Partial<Record<BossId, Vec2>> = {};
    if (parsed.memorialPositions && typeof parsed.memorialPositions === 'object') {
      for (const [k, v] of Object.entries(parsed.memorialPositions)) {
        if (
          VALID_BOSS_SET.has(k) &&
          v &&
          typeof (v as Vec2).x === 'number' &&
          typeof (v as Vec2).y === 'number'
        ) {
          memorials[k as BossId] = { x: (v as Vec2).x, y: (v as Vec2).y };
        }
      }
    }
    const deaths =
      typeof parsed.deaths === 'number' && Number.isFinite(parsed.deaths) && parsed.deaths >= 0
        ? Math.floor(parsed.deaths)
        : 0;
    const elapsedSeconds =
      typeof parsed.elapsedSeconds === 'number' &&
      Number.isFinite(parsed.elapsedSeconds) &&
      parsed.elapsedSeconds >= 0
        ? parsed.elapsedSeconds
        : 0;
    // Preserve explicit flag or infer save presence from migrated legacy saves with real progress
    const hasActiveSave =
      typeof parsed.hasActiveSave === 'boolean'
        ? parsed.hasActiveSave
        : bosses.length > 0 || lore.length > 0 || deaths > 0 || elapsedSeconds > 0;
    return {
      version: 2,
      hasActiveSave,
      introSeen: Boolean(parsed.introSeen),
      discoveredLore: lore,
      defeatedBosses: bosses,
      unlockedPassages: computeUnlockedPassages(bosses),
      memorialPositions: memorials,
      watchersSeen: watchers,
      worldDrainCompleted: Boolean(parsed.worldDrainCompleted),
      endingCompleted: Boolean(parsed.endingCompleted),
      deaths,
      elapsedSeconds,
      immortalUsedInRun: Boolean(parsed.immortalUsedInRun),
    };
  } catch {
    return createDefaultNarrativeSave();
  }
}

export class NarrativeManager {
  private data: NarrativeSaveData;
  private postGameUnlocked: boolean;

  constructor(initial?: NarrativeSaveData, initialPostGameUnlocked?: boolean) {
    this.data = initial ?? this.loadFromStorage();
    this.postGameUnlocked =
      typeof initialPostGameUnlocked === 'boolean'
        ? initialPostGameUnlocked || this.data.endingCompleted
        : this.loadPostGameUnlock() || this.data.endingCompleted;
    if (this.data.endingCompleted) {
      this.savePostGameUnlock(true);
    }
  }

  private loadPostGameUnlock(): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return false;
      }
      const raw = window.localStorage.getItem(POST_GAME_UNLOCKS_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { gameCompleted?: boolean };
      return Boolean(parsed?.gameCompleted);
    } catch {
      return false;
    }
  }

  private savePostGameUnlock(unlocked: boolean): void {
    if (!unlocked) return;
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(
        POST_GAME_UNLOCKS_STORAGE_KEY,
        JSON.stringify({ gameCompleted: true })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private loadFromStorage(): NarrativeSaveData {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return createDefaultNarrativeSave();
      }
      const v2 = window.localStorage.getItem(NARRATIVE_STORAGE_KEY);
      if (v2) return parseNarrativeSave(v2);
      const v1 = window.localStorage.getItem(LEGACY_NARRATIVE_STORAGE_KEY);
      if (v1) return parseNarrativeSave(v1);
      return createDefaultNarrativeSave();
    } catch {
      return createDefaultNarrativeSave();
    }
  }

  private save(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(NARRATIVE_STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore storage quota errors
    }
  }

  public getSnapshot(): NarrativeSaveData {
    return {
      version: 2,
      hasActiveSave: this.data.hasActiveSave,
      introSeen: this.data.introSeen,
      discoveredLore: [...this.data.discoveredLore],
      defeatedBosses: [...this.data.defeatedBosses],
      unlockedPassages: [...this.data.unlockedPassages],
      memorialPositions: { ...this.data.memorialPositions },
      watchersSeen: [...this.data.watchersSeen],
      worldDrainCompleted: this.data.worldDrainCompleted,
      endingCompleted: this.data.endingCompleted,
      deaths: this.data.deaths,
      elapsedSeconds: this.data.elapsedSeconds,
      immortalUsedInRun: this.data.immortalUsedInRun,
    };
  }

  public hasSaveData(): boolean {
    if (this.data.endingCompleted) {
      return false;
    }
    return (
      this.data.hasActiveSave ||
      this.data.defeatedBosses.length > 0 ||
      this.data.discoveredLore.length > 0 ||
      this.data.deaths > 0 ||
      this.data.elapsedSeconds > 0
    );
  }

  public markRunStarted(): void {
    if (!this.data.hasActiveSave) {
      this.data.hasActiveSave = true;
      this.save();
    }
  }

  public getSavedDeaths(): number {
    return this.data.deaths;
  }

  public getSavedElapsedSeconds(): number {
    return this.data.elapsedSeconds;
  }

  public updateRunStats(deaths: number, elapsedSeconds: number): void {
    const cleanDeaths = Math.max(0, Math.floor(deaths));
    const cleanElapsed = Math.max(0, Math.floor(elapsedSeconds));
    if (
      cleanDeaths !== this.data.deaths ||
      Math.abs(cleanElapsed - Math.floor(this.data.elapsedSeconds)) >= 2
    ) {
      this.data.deaths = cleanDeaths;
      this.data.elapsedSeconds = cleanElapsed;
      this.data.hasActiveSave = true;
      this.save();
    }
  }

  public getImmortalUsedInRun(): boolean {
    return this.data.immortalUsedInRun;
  }

  public markImmortalUsedInRun(): void {
    if (!this.data.immortalUsedInRun) {
      this.data.immortalUsedInRun = true;
      this.save();
    }
  }

  public get introSeen(): boolean {
    return this.data.introSeen;
  }

  public markIntroSeen(): void {
    if (!this.data.introSeen) {
      this.data.introSeen = true;
      this.save();
    }
  }

  public discoverLore(loreId: string): boolean {
    if (!isLoreEntryId(loreId)) return false;
    if (this.data.discoveredLore.includes(loreId)) return false;
    this.data.discoveredLore.push(loreId);
    this.data.hasActiveSave = true;
    this.save();
    return true;
  }

  public getDiscoveredLore(): string[] {
    return [...this.data.discoveredLore];
  }

  public recordBossMemorial(bossId: BossId, pos: Vec2): void {
    let changed = false;
    if (!this.data.defeatedBosses.includes(bossId)) {
      this.data.defeatedBosses.push(bossId);
      this.data.unlockedPassages = computeUnlockedPassages(this.data.defeatedBosses);
      changed = true;
    }
    const prev = this.data.memorialPositions[bossId];
    if (!prev || prev.x !== pos.x || prev.y !== pos.y) {
      this.data.memorialPositions[bossId] = { x: pos.x, y: pos.y };
      changed = true;
    }
    if (!this.data.hasActiveSave) {
      this.data.hasActiveSave = true;
      changed = true;
    }
    if (changed) this.save();
  }

  public getDefeatedBosses(): BossId[] {
    return [...this.data.defeatedBosses];
  }

  public getUnlockedPassages(): PassageId[] {
    return [...this.data.unlockedPassages];
  }

  public getMemorialPositions(): Partial<Record<BossId, Vec2>> {
    return { ...this.data.memorialPositions };
  }

  public markWatcherSeen(watcherId: string): void {
    if (!this.data.watchersSeen.includes(watcherId)) {
      this.data.watchersSeen.push(watcherId);
      this.save();
    }
  }

  public hasSeenWatcher(watcherId: string): boolean {
    return this.data.watchersSeen.includes(watcherId);
  }

  public markWorldDrainCompleted(): void {
    if (!this.data.worldDrainCompleted) {
      this.data.worldDrainCompleted = true;
      this.save();
    }
  }

  public isWorldDrainCompleted(): boolean {
    return this.data.worldDrainCompleted;
  }

  public markEndingCompleted(): void {
    this.postGameUnlocked = true;
    this.savePostGameUnlock(true);
    if (!this.data.endingCompleted || this.data.hasActiveSave) {
      this.data.endingCompleted = true;
      this.data.hasActiveSave = false;
      this.save();
    }
  }

  public hasCompletedEnding(): boolean {
    return this.data.endingCompleted;
  }

  public hasPostGameUnlocked(): boolean {
    return this.postGameUnlocked || this.data.endingCompleted;
  }

  public resetRunMemorials(): void {
    this.data.defeatedBosses = [];
    this.data.unlockedPassages = [];
    this.data.memorialPositions = {};
    this.data.worldDrainCompleted = false;
    this.data.endingCompleted = false;
    this.data.deaths = 0;
    this.data.elapsedSeconds = 0;
    this.data.immortalUsedInRun = false;
    this.data.hasActiveSave = true;
    // IMPORTANT: Never clear this.postGameUnlocked or POST_GAME_UNLOCKS_STORAGE_KEY
    this.save();
  }
}
