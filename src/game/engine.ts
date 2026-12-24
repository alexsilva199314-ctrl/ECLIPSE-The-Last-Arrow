import { DynamicAudioSystem } from './audio/DynamicAudioSystem';
import type { MusicContext } from './audio/MusicManager';
import { NarrativeManager } from './narrative/NarrativeManager';
import {
  ALL_BOSS_IDS,
  computeUnlockedPassages,
} from './progression/ElementalProgressionManager';
import { computeCanvasProjection, PixelRenderer, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './renderer';
import {
  buildHudSnapshot,
  createInitialGameState,
  killPlayer,
  resetForRetry,
  resetFullRun,
  returnToTomb,
  startBossRematch,
  startBossRush,
  stepGameState,
} from './simulation';
import { createSpriteBank } from './sprites';
import type { BossId, GameState, HudSnapshot, InputState, SoundEvent } from './types';
import {
  ARENAS,
  createWorld,
  PLAYER_SPAWN,
  THRONE_POS,
  TILE_SIZE,
  type WorldData,
} from './world';
import { initializeGuidingLightForState } from './worldDrain';

const BEST_TIME_STORAGE_KEY = 'eclipse_last_arrow_best_time_v1';
const BOSS_RUSH_BEST_TIME_STORAGE_KEY = 'eclipse_boss_rush_best_v1';

function readStoredBestTime(): number | null {
  try {
    const raw = window.localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const val = Number.parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function writeStoredBestTime(seconds: number): void {
  try {
    window.localStorage.setItem(BEST_TIME_STORAGE_KEY, seconds.toFixed(2));
  } catch {
    // ignore storage errors
  }
}

function readStoredBossRushBestTime(): number | null {
  try {
    const raw = window.localStorage.getItem(BOSS_RUSH_BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const val = Number.parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function writeStoredBossRushBestTime(seconds: number): void {
  try {
    window.localStorage.setItem(BOSS_RUSH_BEST_TIME_STORAGE_KEY, seconds.toFixed(2));
  } catch {
    // ignore storage errors
  }
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private container: HTMLElement;
  private world: WorldData;
  private state: GameState;
  private renderer: PixelRenderer;
  private audio: DynamicAudioSystem;
  private narrative: NarrativeManager;
  private input: InputState;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onAimUpdate?: (aimAngleRad: number) => void;
  private onArrowStateUpdate?: (arrowState: GameState['arrow']['state']) => void;
  private lastAimAngle: number | null = null;
  private lastCursorArrowState: GameState['arrow']['state'] | null = null;
  private hudEmitTimer = 0;
  private lastHudKey = '';
  private resizeObserver: ResizeObserver;
  private destroyed = false;
  private introActive = false;
  private uiModalOpen = false;
  private mobileMode = false;
  private immortalMode = false;
  private gpMoveActive = false;
  private gpAimActive = false;
  private gpPrevShoot = false;
  private gpPrevRoll = false;
  private gpPrevRecall = false;
  private gpPrevInteract = false;
  private gpPrevPause = false;
  private gamepadActive = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean,
    onAimUpdate?: (aimAngleRad: number) => void,
    onArrowStateUpdate?: (arrowState: GameState['arrow']['state']) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onAimUpdate = onAimUpdate;
    this.onArrowStateUpdate = onArrowStateUpdate;

    const canvas = document.createElement('canvas');
    canvas.className = 'w-full h-full block pixel-canvas';
    canvas.setAttribute('data-testid', 'game-canvas');
    canvas.tabIndex = 0;
    container.appendChild(canvas);
    this.canvas = canvas;

    this.world = createWorld();
    this.narrative = new NarrativeManager();
    const urlParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const demoThrone = urlParams?.get('demo_throne') === '1';
    const demoThroneEdge = urlParams?.get('demo_throne_edge') === '1';
    const demoHubComplete = urlParams?.get('demo_hub_complete') === '1';
    const demoTomb = urlParams?.get('demo_tomb') === '1';
    const demoDrain = urlParams?.get('demo_drain') === '1';
    const demoEnding = urlParams?.get('demo_ending') === '1';
    const demoJournal = urlParams?.get('demo_journal') === '1';
    const demoBossRush = urlParams?.get('demo_boss_rush') === '1';
    const demoBossRushVictory = urlParams?.get('demo_boss_rush_victory') === '1';
    const demoDeathParam = urlParams?.get('demo_death');
    const validDemoDeath: BossId | null =
      demoDeathParam && ALL_BOSS_IDS.includes(demoDeathParam as BossId)
        ? (demoDeathParam as BossId)
        : demoDeathParam === '1'
          ? 'guardian'
          : null;
    const demoBossParam = urlParams?.get('demo_boss');
    const validDemoBoss: BossId | null =
      demoBossParam && ALL_BOSS_IDS.includes(demoBossParam as BossId)
        ? (demoBossParam as BossId)
        : null;
    const demoMemorialParam = urlParams?.get('demo_memorial');
    const validDemoMemorial: BossId | null =
      demoMemorialParam && ALL_BOSS_IDS.includes(demoMemorialParam as BossId)
        ? (demoMemorialParam as BossId)
        : demoMemorialParam === '1'
          ? 'guardian'
          : null;
    const startImmediately =
      autostart ||
      demoThrone ||
      demoThroneEdge ||
      demoHubComplete ||
      demoTomb ||
      demoDrain ||
      demoEnding ||
      demoJournal ||
      demoBossRush ||
      demoBossRushVictory ||
      validDemoDeath !== null ||
      validDemoBoss !== null ||
      validDemoMemorial !== null;
    this.state = createInitialGameState(
      readStoredBestTime(),
      startImmediately,
      readStoredBossRushBestTime()
    );
    if (demoEnding) {
      this.applyCompletedDemoState('throne');
      this.state.screenState = 'ending';
    } else if (demoJournal) {
      this.applyCompletedDemoState('hub');
      this.state.endingCompleted = true;
      this.state.discoveredLoreIds = ['sanctuary_altar', 'tomb_statue', 'temple_inscription'];
      this.state.journalOverlayOpen = true;
    } else if (demoBossRush || demoBossRushVictory) {
      this.applyCompletedDemoState('hub');
      this.state.endingCompleted = true;
      this.state.bossRushModalOpen = true;
      if (demoBossRushVictory) {
        const sampleSplits: Partial<Record<BossId, number>> = {
          guardian: 14200,
          matriarch: 21800,
          worldroot: 29400,
          stag: 13600,
          choir: 20500,
          saint: 27900,
          king: 15800,
          leviathan: 22400,
          tide: 30100,
          colossus: 17300,
          oracle: 24100,
          furnace: 31200,
        };
        let totalMs = 0;
        for (const id of ALL_BOSS_IDS) totalMs += sampleSplits[id] ?? 15000;
        this.state.bossRush.completed = true;
        this.state.bossRush.bossSplitsMs = sampleSplits;
        this.state.bossRush.elapsedSeconds = totalMs / 1000;
        this.state.bossRush.deaths = 0;
        this.state.bossRush.newRecord = true;
        this.state.bossRush.bestTimeSeconds = totalMs / 1000;
      }
    } else if (validDemoDeath) {
      this.applyDemoDeathState(validDemoDeath);
    } else if (validDemoMemorial) {
      this.applyDemoMemorialState(validDemoMemorial);
    } else if (validDemoBoss) {
      this.applyDemoBossState(validDemoBoss);
    } else if (demoThrone || demoThroneEdge || demoHubComplete || demoDrain) {
      this.applyCompletedDemoState(
        demoThrone ? 'throne' : demoThroneEdge ? 'throne_edge' : demoDrain ? 'drain' : 'hub'
      );
    } else if (!demoTomb) {
      this.hydrateNarrativeIntoState();
    }
    this.renderer = new PixelRenderer(createSpriteBank());
    this.audio = new DynamicAudioSystem();

    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      moveX: 0,
      moveY: 0,
      touchAimActive: false,
      touchAimAngle: undefined,
      rollHeld: false,
      rollJustPressed: false,
      shootHeld: false,
      shootJustPressed: false,
      shootJustReleased: false,
      recallHeld: false,
      interactJustPressed: false,
      mouseWorldX: this.state.player.x,
      mouseWorldY: this.state.player.y - 40,
      mouseScreenX: 0,
      mouseScreenY: 0,
      hasMouseMoved: false,
    };

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();

    this.bindEvents();
    this.syncBodyDataset();
    this.emitHud(true);

    if (autostart) {
      this.canvas.focus({ preventScroll: true });
    }

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private applyCompletedDemoState(location: 'throne' | 'throne_edge' | 'hub' | 'drain'): void {
    const allPassages = computeUnlockedPassages(ALL_BOSS_IDS);
    this.state.defeatedBosses = [...ALL_BOSS_IDS];
    this.state.unlockedPassages = [...allPassages];
    this.world.unlockedPassages = [...allPassages];
    this.state.memorials = [];
    for (const id of ALL_BOSS_IDS) {
      const b = this.state.bosses[id];
      if (b) {
        b.defeated = true;
        b.active = false;
      }
      const arena = ARENAS[id];
      this.state.memorials.push({
        bossId: id,
        x: arena.center.x,
        y: arena.center.y,
        emergeProgress: 1,
      });
    }
    if (location === 'throne') {
      this.state.player.x = THRONE_POS.x;
      this.state.player.y = THRONE_POS.y + 34;
      this.state.player.facingX = 0;
      this.state.player.facingY = -1;
      this.state.currentBiome = 'throne';
      this.state.visitedBiomes.throne = true;
      this.state.zoneBanner = {
        biomeId: 'throne',
        name: 'Throne of the Eclipse',
        subtitle: 'Above the Silent World',
        timer: 3.6,
      };
      this.state.interactThrone = true;
      initializeGuidingLightForState(this.state, 1);
    } else if (location === 'throne_edge') {
      // Positioned right on the grand ascent threshold showing grey viaduct below & vibrant golden Throne Room above
      this.state.player.x = THRONE_POS.x;
      this.state.player.y = 81.5 * TILE_SIZE;
      this.state.player.facingX = 0;
      this.state.player.facingY = -1;
      this.state.currentBiome = 'throne';
      this.state.visitedBiomes.throne = true;
      this.state.zoneBanner = null;
      initializeGuidingLightForState(this.state, 1);
      this.state.guidingLight.active = true;
      this.state.guidingLight.x = THRONE_POS.x;
      this.state.guidingLight.y = 77 * TILE_SIZE;
      this.state.guidingLight.alpha = 0.92;
      this.state.guidingLight.trail = [
        { x: THRONE_POS.x, y: 81 * TILE_SIZE, alpha: 0.25 },
        { x: THRONE_POS.x, y: 79.5 * TILE_SIZE, alpha: 0.45 },
        { x: THRONE_POS.x, y: 78.2 * TILE_SIZE, alpha: 0.68 },
      ];
    } else {
      this.state.player.x = PLAYER_SPAWN.x;
      this.state.player.y = PLAYER_SPAWN.y;
      this.state.currentBiome = 'sanctuary';
      this.state.visitedBiomes.sanctuary = true;
      this.state.zoneBanner = null;
      initializeGuidingLightForState(this.state, location === 'drain' ? 0.9 : 1);
      if (location === 'drain') {
        this.state.guidingLight.trail = [
          { x: PLAYER_SPAWN.x + 12, y: PLAYER_SPAWN.y - 6, alpha: 0.25 },
          { x: PLAYER_SPAWN.x + 28, y: PLAYER_SPAWN.y - 16, alpha: 0.48 },
          { x: PLAYER_SPAWN.x + 44, y: PLAYER_SPAWN.y - 26, alpha: 0.72 },
        ];
      }
    }
    this.state.cameraX = this.state.player.x;
    this.state.cameraY = location === 'throne_edge' ? 77.5 * TILE_SIZE : this.state.player.y;
    this.state.arrow.x = this.state.player.x;
    this.state.arrow.y = this.state.player.y;
    for (const p of this.state.player.scarfPoints) {
      p.x = this.state.player.x;
      p.y = this.state.player.y;
    }
  }

  private applyDemoDeathState(bossId: BossId): void {
    const priorBoss: BossId = bossId === 'stag' ? 'guardian' : 'stag';
    this.state.defeatedBosses = [priorBoss];
    const unlocked = computeUnlockedPassages(this.state.defeatedBosses);
    this.state.unlockedPassages = [...unlocked];
    this.world.unlockedPassages = [...unlocked];
    this.state.bosses[priorBoss].defeated = true;
    this.state.memorials.push({
      bossId: priorBoss,
      x: ARENAS[priorBoss].center.x,
      y: ARENAS[priorBoss].center.y,
      emergeProgress: 1,
    });
    this.applyDemoBossState(bossId);
    killPlayer(this.state, bossId);
    this.state.deathModalDelayTimer = 0;
    this.state.player.deathTimer = 1.1;
    this.state.fadeAlpha = 0;
    this.state.screenState = 'gameover';
  }

  private applyDemoBossState(bossId: BossId): void {
    const arena = ARENAS[bossId];
    const boss = this.state.bosses[bossId];
    const allPassages = computeUnlockedPassages(ALL_BOSS_IDS);
    this.state.unlockedPassages = [...allPassages];
    this.world.unlockedPassages = [...allPassages];
    this.world.sealedBossId = bossId;
    this.world.sealedGateProgress = 1;
    this.state.activeBossId = bossId;
    this.state.currentBiome = arena.biome;
    this.state.visitedBiomes[arena.biome] = true;

    boss.active = true;
    boss.introTimer = 0;
    boss.submerged = 0;
    boss.shieldActive = false;
    boss.weakExposed = true;
    boss.weakExposeAmount = 1;
    boss.state = 'recover';
    boss.stateTimer = 8.0;

    // Position player cleanly on the open side of the boss for immediate combat/visual inspection
    const offsetX = bossId === 'stag' ? 78 : 0;
    const offsetY = bossId === 'stag' ? 12 : 74;
    this.state.player.x = boss.x + offsetX;
    this.state.player.y = boss.y + offsetY;
    this.state.player.aimAngle = Math.atan2(boss.y - this.state.player.y, boss.x - this.state.player.x);
    this.state.player.facingX = Math.cos(this.state.player.aimAngle);
    this.state.player.facingY = Math.sin(this.state.player.aimAngle);
    this.state.cameraX = this.state.player.x * 0.62 + boss.x * 0.38;
    this.state.cameraY = this.state.player.y * 0.62 + boss.y * 0.38;
    this.state.arrow.x = this.state.player.x;
    this.state.arrow.y = this.state.player.y;
    for (const p of this.state.player.scarfPoints) {
      p.x = this.state.player.x;
      p.y = this.state.player.y;
    }
  }

  private applyDemoMemorialState(bossId: BossId): void {
    const arena = ARENAS[bossId];
    this.state.defeatedBosses = [bossId];
    const unlocked = computeUnlockedPassages(this.state.defeatedBosses);
    this.state.unlockedPassages = [...unlocked];
    this.world.unlockedPassages = [...unlocked];
    this.state.bosses[bossId].defeated = true;
    this.state.bosses[bossId].active = false;
    this.state.memorials.push({
      bossId,
      x: arena.center.x,
      y: arena.center.y,
      emergeProgress: 1,
    });
    this.state.player.x = arena.center.x;
    this.state.player.y = arena.center.y + 34;
    this.state.cameraX = arena.center.x;
    this.state.cameraY = arena.center.y;
    this.state.currentBiome = arena.biome;
    this.state.visitedBiomes[arena.biome] = true;
    this.state.memorialOverlay = { bossId };
    this.state.screenState = 'playing';
  }

  private hydrateNarrativeIntoState(): void {
    this.state.discoveredLoreIds = this.narrative.getDiscoveredLore();
    this.state.endingCompleted = this.narrative.hasCompletedEnding();
    const savedDefeated = this.narrative.getDefeatedBosses();
    const savedMemorials = this.narrative.getMemorialPositions();
    if (this.narrative.hasSaveData()) {
      this.state.deaths = this.narrative.getSavedDeaths();
      this.state.elapsedRunTime = this.narrative.getSavedElapsedSeconds();
    }
    if (savedDefeated.length > 0) {
      this.state.defeatedBosses = [...savedDefeated];
      const unlocked = computeUnlockedPassages(savedDefeated);
      this.state.unlockedPassages = [...unlocked];
      this.world.unlockedPassages = [...unlocked];
      for (const id of savedDefeated) {
        if (this.state.bosses[id]) {
          this.state.bosses[id].defeated = true;
          this.state.bosses[id].active = false;
        }
        const pos = savedMemorials[id];
        if (pos) {
          this.state.memorials.push({
            bossId: id,
            x: pos.x,
            y: pos.y,
            emergeProgress: 1,
          });
        }
      }
      if (savedDefeated.length >= ALL_BOSS_IDS.length) {
        initializeGuidingLightForState(
          this.state,
          this.narrative.isWorldDrainCompleted() ? 1 : 0.35
        );
      }
    }
  }

  private persistNarrativeDiff(): void {
    for (const loreId of this.state.discoveredLoreIds) {
      this.narrative.discoverLore(loreId);
    }
    for (const m of this.state.memorials) {
      if (!this.narrative.getMemorialPositions()[m.bossId]) {
        this.narrative.recordBossMemorial(m.bossId, { x: m.x, y: m.y });
      }
    }
    for (const watcherId of Object.keys(this.state.watcherFades)) {
      if (!this.narrative.hasSeenWatcher(watcherId)) {
        this.narrative.markWatcherSeen(watcherId);
      }
    }
    if (this.state.worldDrainProgress >= 0.98 && !this.narrative.isWorldDrainCompleted()) {
      this.narrative.markWorldDrainCompleted();
    }
    if (
      !this.state.bossRush.active &&
      !this.state.bossRush.completed &&
      this.state.rematchBossId === null &&
      (this.state.screenState === 'playing' ||
        this.state.screenState === 'paused' ||
        this.state.screenState === 'gameover')
    ) {
      this.narrative.updateRunStats(this.state.deaths, this.state.elapsedRunTime);
    }
  }

  public markEndingCompleted(): void {
    this.state.endingCompleted = true;
    this.narrative.markEndingCompleted();
    this.emitHud(true);
  }

  public hasSeenIntro(): boolean {
    return this.narrative.introSeen;
  }

  public markIntroSeen(): void {
    this.narrative.markIntroSeen();
  }

  public setIntroActive(active: boolean): void {
    this.introActive = active;
    if (active) {
      this.audio.unlock();
      this.clearHeldInputs();
    }
  }

  public setUiModalOpen(open: boolean): void {
    this.uiModalOpen = open;
    if (open) {
      this.clearHeldInputs();
    }
  }

  public closeMemorialOverlay(): void {
    if (!this.state.memorialOverlay) return;
    this.state.memorialOverlay = null;
    this.clearHeldInputs();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public closeJournalOverlay(): void {
    if (!this.state.journalOverlayOpen) return;
    this.state.journalOverlayOpen = false;
    this.clearHeldInputs();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public closeBossRushModal(): void {
    if (!this.state.bossRushModalOpen) return;
    const wasCompleted = this.state.bossRush.completed;
    this.state.bossRushModalOpen = false;
    if (wasCompleted) {
      returnToTomb(this.state, this.world);
    }
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public startBossRush(): void {
    this.audio.unlock();
    startBossRush(this.state, this.world);
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  private hasBlockingInGameOverlay(): boolean {
    return (
      Boolean(this.state.memorialOverlay) ||
      this.state.journalOverlayOpen ||
      this.state.bossRushModalOpen
    );
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const maxDpr = this.mobileMode ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  public setMobileMode(isMobile: boolean): void {
    if (this.mobileMode === isMobile) return;
    this.mobileMode = isMobile;
    if (!isMobile) {
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.input.touchAimActive = false;
      this.input.touchAimAngle = undefined;
    } else {
      this.input.hasMouseMoved = false;
    }
    this.handleResize();
  }

  public setTouchMove(x: number, y: number): void {
    if (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing') {
      this.input.moveX = 0;
      this.input.moveY = 0;
      return;
    }
    if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
      this.gamepadActive = false;
    }
    this.input.moveX = Math.max(-1, Math.min(1, x));
    this.input.moveY = Math.max(-1, Math.min(1, y));
  }

  /**
   * Computes a smart fallback aim angle for quick-tap mobile shots (without dragging):
   * aims toward an active boss's weak point if in combat, else keeps the archer's facing angle.
   */
  public getQuickTapAimAngle(): number {
    const p = this.state.player;
    if (this.state.activeBossId) {
      const boss = this.state.bosses[this.state.activeBossId];
      if (boss && boss.active && !boss.defeated && !boss.dying) {
        const tx = boss.x + boss.weakOffset.x;
        const ty = boss.y + boss.weakOffset.y;
        return Math.atan2(ty - p.y, tx - p.x);
      }
    }
    return p.aimAngle;
  }

  public touchStartDraw(angleRad?: number): void {
    this.audio.unlock();
    this.gamepadActive = false;
    if (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing') return;
    if (typeof angleRad === 'number' && Number.isFinite(angleRad)) {
      this.input.touchAimActive = true;
      this.input.touchAimAngle = angleRad;
    } else {
      this.input.touchAimActive = true;
      this.input.touchAimAngle = this.getQuickTapAimAngle();
    }
    this.input.shootHeld = true;
    this.input.shootJustPressed = true;
  }

  public touchUpdateAim(angleRad: number): void {
    if (!Number.isFinite(angleRad)) return;
    this.input.touchAimActive = true;
    this.input.touchAimAngle = angleRad;
  }

  public touchReleaseDraw(cancel = false, releaseAngleRad?: number): void {
    if (cancel) {
      this.input.shootHeld = false;
      this.input.touchAimActive = false;
      this.input.touchAimAngle = undefined;
      if (this.state.arrow.state === 'charging') {
        this.state.arrow.state = 'held';
        this.state.player.drawCharge = 0;
      }
      return;
    }

    if (typeof releaseAngleRad === 'number' && Number.isFinite(releaseAngleRad)) {
      this.input.touchAimActive = true;
      this.input.touchAimAngle = releaseAngleRad;
    }
    if (this.input.shootHeld) {
      this.input.shootJustReleased = true;
    }
    this.input.shootHeld = false;
    // IMPORTANT: Do NOT clear touchAimActive here! It must stay active through the next
    // stepGameState tick so stepPlayer & stepArrow fire along touchAimAngle rather than
    // falling back to the left-joystick walking direction on the release frame.
  }

  public setTouchRecall(held: boolean): void {
    this.audio.unlock();
    if (held && (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing')) {
      return;
    }
    this.input.recallHeld = held;
  }

  public triggerTouchDodge(): void {
    this.audio.unlock();
    if (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing') return;
    this.input.rollJustPressed = true;
  }

  public triggerTouchInteract(): void {
    this.audio.unlock();
    if (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing') return;
    this.input.interactJustPressed = true;
  }

  public getDrawCharge(): number {
    return this.state.player.drawCharge;
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: this.state.cameraX, y: this.state.cameraY };
    }
    const dprX = this.canvas.width / rect.width;
    const dprY = this.canvas.height / rect.height;
    const px = (clientX - rect.left) * dprX;
    const py = (clientY - rect.top) * dprY;

    const proj = computeCanvasProjection(this.canvas.width, this.canvas.height);
    const vx = (px - proj.dx) / proj.scale;
    const vy = (py - proj.dy) / proj.scale;

    return {
      x: this.state.cameraX - VIRTUAL_WIDTH / 2 + vx,
      y: this.state.cameraY - VIRTUAL_HEIGHT / 2 + vy,
    };
  }

  private clearHeldInputs(): void {
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.touchAimActive = false;
    this.input.touchAimAngle = undefined;
    this.input.rollHeld = false;
    this.input.rollJustPressed = false;
    this.input.shootHeld = false;
    this.input.shootJustPressed = false;
    this.input.shootJustReleased = false;
    this.input.recallHeld = false;
    this.input.interactJustPressed = false;
  }

  private syncBodyDataset(): void {
    const s = this.state.screenState;
    document.body.dataset.state = s === 'victory' ? 'gameover' : s;
    document.body.dataset.screen = s;
    document.body.dataset.bossesDefeated = String(this.state.defeatedBosses.length);
  }

  public hasSaveData(): boolean {
    return this.narrative.hasSaveData();
  }

  public continueSavedGame(): void {
    if (!this.narrative.hasSaveData()) return;
    this.audio.unlock();
    this.world = createWorld();
    this.state = createInitialGameState(
      this.state.bestTimeSeconds,
      true,
      this.state.bossRush.bestTimeSeconds
    );
    this.state.immortalMode = this.immortalMode;
    this.hydrateNarrativeIntoState();
    this.narrative.markRunStarted();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public startNewGameAfterIntro(): void {
    this.audio.unlock();
    this.narrative.resetRunMemorials();
    this.narrative.markRunStarted();
    this.world = createWorld();
    this.state = resetFullRun(this.state, this.world);
    this.state.immortalMode = this.immortalMode;
    this.state.discoveredLoreIds = this.narrative.getDiscoveredLore();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.state.screenState === 'title') {
      this.world = createWorld();
      this.state = createInitialGameState(
        this.state.bestTimeSeconds,
        true,
        this.state.bossRush.bestTimeSeconds
      );
      this.hydrateNarrativeIntoState();
      this.narrative.markRunStarted();
    } else if (this.state.screenState === 'gameover') {
      resetForRetry(this.state, this.world);
    } else if (this.state.screenState === 'victory' || this.state.screenState === 'ending') {
      this.narrative.resetRunMemorials();
      this.world = createWorld();
      this.state = resetFullRun(this.state, this.world);
      this.state.discoveredLoreIds = this.narrative.getDiscoveredLore();
    } else if (this.state.screenState === 'paused') {
      this.state.screenState = 'playing';
    }
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public togglePause(): void {
    if (this.state.memorialOverlay) {
      this.closeMemorialOverlay();
      return;
    }
    if (this.state.journalOverlayOpen) {
      this.closeJournalOverlay();
      return;
    }
    if (this.state.bossRushModalOpen) {
      this.closeBossRushModal();
      return;
    }
    if (this.state.screenState === 'playing') {
      this.state.screenState = 'paused';
      this.clearHeldInputs();
      this.syncBodyDataset();
      this.emitHud(true);
    } else if (this.state.screenState === 'paused') {
      this.state.screenState = 'playing';
      this.clearHeldInputs();
      this.syncBodyDataset();
      this.emitHud(true);
      this.canvas.focus({ preventScroll: true });
    }
  }

  public restartRun(): void {
    this.audio.unlock();
    this.narrative.resetRunMemorials();
    this.world = createWorld();
    this.state = resetFullRun(this.state, this.world);
    this.state.immortalMode = this.immortalMode;
    this.state.discoveredLoreIds = this.narrative.getDiscoveredLore();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public setImmortalMode(enabled: boolean): void {
    this.immortalMode = enabled;
    this.state.immortalMode = enabled;
    this.emitHud(true);
  }

  public toggleImmortalMode(): boolean {
    this.setImmortalMode(!this.immortalMode);
    return this.immortalMode;
  }

  public retryFromCheckpoint(): void {
    this.audio.unlock();
    resetForRetry(this.state, this.world);
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public returnToTomb(): void {
    this.audio.unlock();
    returnToTomb(this.state, this.world);
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public startBossRematch(bossId: BossId): void {
    this.audio.unlock();
    this.state.journalOverlayOpen = false;
    this.state.bossRushModalOpen = false;
    startBossRematch(this.state, this.world, bossId);
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public returnToTitle(): void {
    this.persistNarrativeDiff();
    this.world = createWorld();
    this.state = createInitialGameState(
      this.state.bestTimeSeconds,
      false,
      this.state.bossRush.bestTimeSeconds
    );
    this.state.immortalMode = this.immortalMode;
    this.hydrateNarrativeIntoState();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMasterMute();
    this.emitHud(true);
    return muted;
  }

  public toggleMusicMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMusicMute();
    this.emitHud(true);
    return muted;
  }

  public toggleAmbienceMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleAmbienceMute();
    this.emitHud(true);
    return muted;
  }

  public setMusicVolume(vol: number): void {
    this.audio.unlock();
    this.audio.setMusicVolume(vol);
    this.emitHud(true);
  }

  public setSfxVolume(vol: number): void {
    this.audio.unlock();
    this.audio.setSfxVolume(vol);
    this.emitHud(true);
  }

  public setAmbienceVolume(vol: number): void {
    this.audio.unlock();
    this.audio.setAmbienceVolume(vol);
    this.emitHud(true);
  }

  private resolveMusicContext(): { context: MusicContext; bossId: BossId | null; bossPhase: number } {
    if (this.introActive) {
      return { context: 'intro', bossId: null, bossPhase: 1 };
    }
    const s = this.state.screenState;
    if (s === 'title') return { context: 'menu', bossId: null, bossPhase: 1 };
    if (s === 'ending') return { context: 'true_ending', bossId: null, bossPhase: 1 };
    if (s === 'victory') return { context: 'victory', bossId: null, bossPhase: 1 };
    if (s === 'gameover' || !this.state.player.alive) {
      return { context: 'death', bossId: null, bossPhase: 1 };
    }
    if (this.state.memorialOverlay || this.state.memorialMusicTimer > 0) {
      return { context: 'memorial', bossId: null, bossPhase: 1 };
    }
    if (this.state.activeBossId) {
      const b = this.state.bosses[this.state.activeBossId];
      if (!b.defeated) {
        if (b.introTimer > 0) {
          return { context: 'boss_intro', bossId: b.id, bossPhase: b.phase };
        }
        if (b.dying) {
          return { context: 'memorial', bossId: null, bossPhase: 1 };
        }
        return { context: 'boss_combat', bossId: b.id, bossPhase: b.phase };
      }
    }
    if (this.state.defeatedBosses.length >= ALL_BOSS_IDS.length) {
      return { context: 'throne_silence', bossId: null, bossPhase: 1 };
    }
    if (this.state.approachIntensity > 0.16) {
      return { context: 'approach', bossId: null, bossPhase: 1 };
    }
    if (this.state.loreOverlay) {
      return { context: 'lore', bossId: null, bossPhase: 1 };
    }
    return { context: 'explore', bossId: null, bossPhase: 1 };
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!target || !(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private pollGamepad(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      if (this.gpMoveActive) {
        this.input.moveX = 0;
        this.input.moveY = 0;
        this.gpMoveActive = false;
      }
      if (this.gpPrevShoot) {
        this.input.shootHeld = false;
        this.gpPrevShoot = false;
      }
      if (this.gpPrevRecall) {
        this.input.recallHeld = false;
        this.gpPrevRecall = false;
      }
      this.gpAimActive = false;
      this.gpPrevRoll = false;
      this.gpPrevInteract = false;
      this.gpPrevPause = false;
      this.gamepadActive = false;
      return;
    }

    if (this.introActive || this.uiModalOpen || this.hasBlockingInGameOverlay()) return;

    const btn = (idx: number): boolean => Boolean(pad!.buttons[idx] && (pad!.buttons[idx].pressed || pad!.buttons[idx].value > 0.4));
    const pausePressed = btn(9);
    if (pausePressed) {
      this.gamepadActive = true;
    }
    if (pausePressed && !this.gpPrevPause) {
      if (this.state.screenState === 'playing' || this.state.screenState === 'paused') {
        this.togglePause();
      }
    }
    this.gpPrevPause = pausePressed;

    if (this.state.screenState === 'gameover') {
      const confirmPressed = btn(0) || btn(9);
      if (confirmPressed) this.gamepadActive = true;
      if (confirmPressed && !this.gpPrevShoot) {
        this.retryFromCheckpoint();
      }
      this.gpPrevShoot = confirmPressed;
      return;
    }

    if (this.state.screenState !== 'playing') return;

    // Left stick movement (+ D-pad fallback)
    const lx = pad.axes[0] ?? 0;
    const ly = pad.axes[1] ?? 0;
    const dpadX = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
    const dpadY = (btn(13) ? 1 : 0) - (btn(12) ? 1 : 0);
    const lMag = Math.hypot(lx, ly);
    if (dpadX !== 0 || dpadY !== 0) {
      const dm = Math.hypot(dpadX, dpadY);
      this.input.moveX = dpadX / dm;
      this.input.moveY = dpadY / dm;
      this.gpMoveActive = true;
      this.gamepadActive = true;
    } else if (lMag > 0.2) {
      const scaled = Math.min(1, (lMag - 0.2) / 0.8);
      this.input.moveX = (lx / lMag) * scaled;
      this.input.moveY = (ly / lMag) * scaled;
      this.gpMoveActive = true;
      this.gamepadActive = true;
    } else if (this.gpMoveActive) {
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.gpMoveActive = false;
    }

    // Right stick 360-degree aiming
    const rx = pad.axes[2] ?? 0;
    const ry = pad.axes[3] ?? 0;
    if (Math.hypot(rx, ry) > 0.25) {
      this.input.touchAimActive = true;
      this.input.touchAimAngle = Math.atan2(ry, rx);
      this.input.hasMouseMoved = false;
      this.gpAimActive = true;
      this.gamepadActive = true;
    } else if (this.gpAimActive && !this.gpPrevShoot) {
      this.gpAimActive = false;
    }

    // Shoot / Draw bow: RT (7), RB (5), or A (0)
    const shootDown = btn(7) || btn(5) || btn(0);
    if (shootDown) this.gamepadActive = true;
    if (shootDown && !this.gpPrevShoot) {
      this.audio.unlock();
      this.input.shootHeld = true;
      this.input.shootJustPressed = true;
    } else if (!shootDown && this.gpPrevShoot) {
      if (this.input.shootHeld) this.input.shootJustReleased = true;
      this.input.shootHeld = false;
    }
    this.gpPrevShoot = shootDown;

    // Dodge roll: B (1) or LT (6)
    const rollDown = btn(1) || btn(6);
    if (rollDown) this.gamepadActive = true;
    if (rollDown && !this.gpPrevRoll) {
      this.audio.unlock();
      this.input.rollJustPressed = true;
    }
    if (rollDown || this.gpPrevRoll) {
      this.input.rollHeld = rollDown;
    }
    this.gpPrevRoll = rollDown;

    // Recall arrow: X (2) or LB (4)
    const recallDown = btn(2) || btn(4);
    if (recallDown) this.gamepadActive = true;
    if (recallDown || this.gpPrevRecall) {
      this.input.recallHeld = recallDown;
    }
    this.gpPrevRecall = recallDown;

    // Interact: Y (3)
    const interactDown = btn(3);
    if (interactDown) this.gamepadActive = true;
    if (interactDown && !this.gpPrevInteract) {
      this.audio.unlock();
      this.input.interactJustPressed = true;
    }
    this.gpPrevInteract = interactDown;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isEditableTarget(e.target)) {
      return;
    }
    this.gamepadActive = false;

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (this.introActive || this.uiModalOpen) {
      return;
    }

    if (this.hasBlockingInGameOverlay()) {
      // In-game modals handle their own Escape/keyboard shortcuts
      return;
    }

    if (this.state.screenState === 'title') {
      // MainMenu handles explicit Novo Jogo / Continuar buttons (never bypass Intro on Space/Enter)
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state.screenState === 'playing' || this.state.screenState === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    // KeyR only retries from the death screen — never silently wipes an active run
    if (code === 'KeyR' && this.state.screenState === 'gameover') {
      this.retryFromCheckpoint();
      return;
    }

    if (this.state.screenState === 'gameover' || this.state.screenState === 'victory') {
      if (code === 'Enter' || code === 'Space') {
        if (this.state.screenState === 'gameover') this.retryFromCheckpoint();
        else this.restartRun();
      }
      return;
    }

    if (this.state.screenState !== 'playing') return;

    if (code === 'KeyW' || code === 'ArrowUp') this.input.up = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = true;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
    if (code === 'Space' && !e.repeat) {
      if (!this.input.rollHeld) {
        this.input.rollJustPressed = true;
      }
      this.input.rollHeld = true;
    }
    if (code === 'KeyQ') {
      this.input.recallHeld = true;
    }
    if (code === 'KeyE' && !e.repeat) {
      this.input.interactJustPressed = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (this.isEditableTarget(e.target)) {
      return;
    }
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') this.input.up = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = false;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
    if (code === 'Space') this.input.rollHeld = false;
    if (code === 'KeyQ') this.input.recallHeld = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.mobileMode) return;
    this.input.mouseScreenX = e.clientX;
    this.input.mouseScreenY = e.clientY;
    this.input.hasMouseMoved = true;
    const worldPos = this.screenToWorld(e.clientX, e.clientY);
    this.input.mouseWorldX = worldPos.x;
    this.input.mouseWorldY = worldPos.y;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.mobileMode) return;
    this.gamepadActive = false;
    this.audio.unlock();
    if (this.introActive || this.hasBlockingInGameOverlay() || this.state.screenState !== 'playing') return;
    if (e.button === 0) {
      this.input.shootHeld = true;
      this.input.shootJustPressed = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.input.recallHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (this.mobileMode) return;
    if (e.button === 0) {
      if (this.input.shootHeld) this.input.shootJustReleased = true;
      this.input.shootHeld = false;
    } else if (e.button === 2) {
      this.input.recallHeld = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private onResizeEvent = (): void => {
    this.handleResize();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResizeEvent);
    document.addEventListener('fullscreenchange', this.onResizeEvent);
    document.addEventListener('webkitfullscreenchange', this.onResizeEvent);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResizeEvent);
    document.removeEventListener('fullscreenchange', this.onResizeEvent);
    document.removeEventListener('webkitfullscreenchange', this.onResizeEvent);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const dt = Math.min(rawDt, 0.05);

    // Keep mouse world projection fresh as camera moves
    if (this.input.hasMouseMoved) {
      const worldPos = this.screenToWorld(this.input.mouseScreenX, this.input.mouseScreenY);
      this.input.mouseWorldX = worldPos.x;
      this.input.mouseWorldY = worldPos.y;
    }

    this.pollGamepad();

    const prevScreen = this.state.screenState;
    const prevBest = this.state.bestTimeSeconds;
    const prevBossRushBest = this.state.bossRush.bestTimeSeconds;

    stepGameState(this.state, this.world, this.input, dt);

    // Clear one-shot edge triggers after simulation tick
    this.input.rollJustPressed = false;
    this.input.shootJustPressed = false;
    this.input.shootJustReleased = false;
    this.input.interactJustPressed = false;
    if (!this.input.shootHeld && this.input.touchAimActive) {
      this.input.touchAimActive = false;
    }

    if (this.state.bestTimeSeconds !== prevBest && this.state.bestTimeSeconds !== null) {
      writeStoredBestTime(this.state.bestTimeSeconds);
    }
    if (
      this.state.bossRush.bestTimeSeconds !== prevBossRushBest &&
      this.state.bossRush.bestTimeSeconds !== null
    ) {
      writeStoredBossRushBestTime(this.state.bossRush.bestTimeSeconds);
    }
    this.persistNarrativeDiff();
    if (this.state.screenState !== prevScreen) {
      this.syncBodyDataset();
      this.emitHud(true);
    }

    // Subtle tactile Gamepad vibration on impactful combat & bow events
    this.triggerGamepadRumble(this.state.soundQueue);

    // Dynamic audio playback (separate Music & SFX channels)
    this.audio.playEvents(this.state.soundQueue);
    const musicCtx = this.resolveMusicContext();
    this.audio.update({
      dt,
      context: musicCtx.context,
      biome: this.state.currentBiome,
      bossId: musicCtx.bossId,
      bossPhase: musicCtx.bossPhase,
      approachIntensity: this.state.approachIntensity,
      paused: this.state.screenState === 'paused',
    });

    // Sync player aim angle & arrow state directly to custom arrowhead cursor (zero HUD throttle lag)
    if (
      this.onAimUpdate &&
      (this.lastAimAngle === null || Math.abs(this.state.player.aimAngle - this.lastAimAngle) > 0.002)
    ) {
      this.lastAimAngle = this.state.player.aimAngle;
      this.onAimUpdate(this.state.player.aimAngle);
    }
    if (this.onArrowStateUpdate && this.state.arrow.state !== this.lastCursorArrowState) {
      this.lastCursorArrowState = this.state.arrow.state;
      this.onArrowStateUpdate(this.state.arrow.state);
    }

    // Render crisp pixel art canvas (skip while opaque fullscreen Main Menu / Intro / Ending cover viewport)
    if (!this.introActive && this.state.screenState !== 'ending' && this.state.screenState !== 'title') {
      this.renderer.render(this.canvas, this.state, this.world);
    }

    // Throttled discrete HUD emit
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private emitHud(force: boolean): void {
    const snap = buildHudSnapshot(
      this.state,
      this.audio.getSettings(),
      this.audio.musicMuted,
      this.narrative.hasSaveData(),
      this.gamepadActive
    );
    const key = JSON.stringify({
      s: snap.screenState,
      a: snap.arrowState,
      p: snap.playerAlive,
      b: snap.activeBoss,
      d: snap.defeatedBosses.length,
      up: snap.unlockedPassages.length,
      ec: snap.endingCompleted,
      k: snap.deaths,
      t: Math.floor(snap.elapsedSeconds),
      z: snap.zoneBanner ? `${snap.zoneBanner.biomeId}_${snap.zoneBanner.alpha.toFixed(1)}` : null,
      pb: snap.passageBanner ? `${snap.passageBanner.passageId}_${snap.passageBanner.alpha.toFixed(1)}` : null,
      sh: snap.sealedPassageHint ? `${snap.sealedPassageHint.passageId}_${snap.sealedPassageHint.alpha.toFixed(1)}` : null,
      i: snap.interactPrompt,
      ik: snap.interactTargetKind,
      l: snap.loreOverlay ? (snap.loreOverlay.loreId ?? snap.loreOverlay.title) : null,
      mo: snap.memorialOverlay ? snap.memorialOverlay.bossId : null,
      m: snap.muted,
      mm: snap.musicMuted,
      am: snap.ambienceMuted,
      mv: Math.round(snap.musicVolume * 100),
      sv: Math.round(snap.sfxVolume * 100),
      av: Math.round(snap.ambienceVolume * 100),
      v: snap.bossBannerVictory ? snap.bossBannerVictory.bossId : null,
      ld: snap.lastDefeatBossId,
      dlc: snap.discoveredLoreCount,
      we: snap.watcherEchoTimer > 0.1 ? 1 : 0,
      hs: snap.hasSaveData ? 1 : 0,
      im: snap.immortalMode ? 1 : 0,
      gp: snap.gamepadActive ? 1 : 0,
      rm: snap.isRematchActive ? 1 : 0,
      jo: snap.journalOverlayOpen ? 1 : 0,
      brm: snap.bossRushModalOpen ? 1 : 0,
      bra: snap.bossRush.active ? 1 : 0,
      bri: snap.bossRush.bossIndex,
      brc: snap.bossRush.completed ? 1 : 0,
      brt: Math.floor(snap.bossRush.elapsedSeconds * 10),
      brd: snap.bossRush.deaths,
    });
    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onHudUpdate(snap);
    }
  }

  private triggerGamepadRumble(soundEvents: SoundEvent[]): void {
    if (!this.gamepadActive || soundEvents.length === 0) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;

    let best: { duration: number; strong: number; weak: number } | null = null;
    for (let i = 0; i < soundEvents.length; i++) {
      const ev = soundEvents[i];
      let candidate: { duration: number; strong: number; weak: number } | null = null;
      if (ev.type === 'boss_recall_hit') {
        candidate = { duration: 240, strong: 0.92, weak: 0.85 };
      } else if (ev.type === 'boss_die') {
        candidate = { duration: 320, strong: 0.95, weak: 0.72 };
      } else if (ev.type === 'player_die') {
        candidate = { duration: 260, strong: 0.88, weak: 0.65 };
      } else if (ev.type === 'boss_hit') {
        candidate = { duration: 180, strong: 0.75, weak: 0.55 };
      } else if (ev.type === 'arrow_deflect') {
        candidate = { duration: 75, strong: 0.18, weak: 0.35 };
      } else if (ev.type === 'bell_ring') {
        candidate = { duration: 90, strong: 0.15, weak: 0.42 };
      } else if (ev.type === 'bow_full_charge') {
        candidate = { duration: 60, strong: 0.1, weak: 0.28 };
      }
      if (candidate && (!best || candidate.strong > best.strong)) {
        best = candidate;
      }
    }
    if (!best) return;

    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad || !pad.connected) continue;
        const actuator = (
          pad as Gamepad & {
            vibrationActuator?: {
              playEffect?: (
                type: string,
                params: {
                  startDelay: number;
                  duration: number;
                  weakMagnitude: number;
                  strongMagnitude: number;
                }
              ) => Promise<string>;
            };
          }
        ).vibrationActuator;
        if (actuator && typeof actuator.playEffect === 'function') {
          void actuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: best.duration,
            weakMagnitude: best.weak,
            strongMagnitude: best.strong,
          });
          break;
        }
      }
    } catch {
      // Ignore unsupported gamepad vibration APIs
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.audio.destroy();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
