import {
  createBosses,
  getBossWeakPointWorld,
  stepBossAI,
  triggerBossHit,
  unlockMasterySeal,
} from './bosses';
import {
  circleInCone,
  circleIntersectsRing,
  circlesOverlap,
  clamp,
  damp,
  dist,
  normalize,
  pointInRect,
  segmentCircleIntersect,
} from './math';
import type {
  AmbientMote,
  BiomeId,
  BossId,
  GameState,
  HudSnapshot,
  InputState,
  Particle,
  Prop,
} from './types';
import type { AudioMixerSettings } from './audio/DynamicAudioSystem';
import { ALL_LORE_IDS } from './narrative/LoreDatabase';
import { BossUnlockManager } from './progression/BossUnlockManager';
import {
  ALL_BOSS_IDS,
  BOSS_RUSH_ORDER,
  computeElementalProgress,
} from './progression/ElementalProgressionManager';
import { isArrowEnRouteToOpenWeakPoint, isArrowHitValidForWeakPoint } from './weakPoints';
import {
  advanceTutorialMovement,
  buildTutorialHudSummary,
  createActiveTutorialState,
  createInactiveTutorialState,
  markTutorialCompleted,
  recordTutorialDodge,
  recordTutorialRecallComplete,
  recordTutorialSentinelHit,
  type TutorialMode,
  type TutorialReturnSnapshot,
} from './tutorial/CombatTutorial';
import {
  ARENAS,
  BIOME_LABELS,
  BOSS_RUSH_TEMPLE_CENTER,
  BOSS_RUSH_TEMPLE_SPAWN,
  getBiomeAtWorld,
  isPassageBlocked,
  isWorldPointBlocked,
  PLAYER_SPAWN,
  resolveCircleWorldCollision,
  SANCTUARY_CENTER,
  THRONE_POS,
  TILE_SIZE,
  TUTORIAL_ARENA_CENTER,
  TUTORIAL_PLAYER_SPAWN,
  TUTORIAL_SENTINEL_HOME,
  type WorldData,
} from './world';
import { stepWorldDrainAndGuidingLight } from './worldDrain';

const PLAYER_RADIUS = 6;
const PLAYER_MOVE_SPEED = 112;
const PLAYER_AIM_SPEED = 54;
const PLAYER_ROLL_SPEED = 218;
const PLAYER_ROLL_DURATION = 0.25;
const PLAYER_ROLL_COOLDOWN = 0.20;
const PLAYER_ROLL_BUFFER_WINDOW = 0.08;
const ARROW_MIN_SPEED = 320;
const ARROW_MAX_SPEED = 490;
const ARROW_RECALL_SPEED = 410;
const PARTICLE_POOL_SIZE = 320;
const MOTE_COUNT = 64;

function createParticlePool(): Particle[] {
  const pool: Particle[] = [];
  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 2,
      color: '#ffffff',
      alpha: 1,
      life: 0,
      maxLife: 0.5,
      gravity: 0,
      glow: false,
    });
  }
  return pool;
}

function createAmbientMotes(cx: number, cy: number): AmbientMote[] {
  const motes: AmbientMote[] = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    motes.push({
      x: cx + (Math.random() - 0.5) * 520,
      y: cy + (Math.random() - 0.5) * 320,
      vx: (Math.random() - 0.5) * 10,
      vy: -4 - Math.random() * 10,
      size: Math.random() > 0.7 ? 2 : 1,
      color: '#e6c373',
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return motes;
}

export function spawnParticles(
  state: GameState,
  x: number,
  y: number,
  count: number,
  color: string,
  speedMin: number,
  speedMax: number,
  life = 0.45,
  size = 2,
  glow = false
): void {
  for (let i = 0; i < count; i++) {
    const p = state.particles[state.particleCursor];
    state.particleCursor = (state.particleCursor + 1) % state.particles.length;
    const a = Math.random() * Math.PI * 2;
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = 3 + Math.random() * 4;
    p.vx = Math.cos(a) * sp;
    p.vy = Math.sin(a) * sp;
    p.vz = 15 + Math.random() * 25;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.life = 0;
    p.maxLife = life * (0.75 + Math.random() * 0.5);
    p.gravity = 70;
    p.glow = glow;
  }
}

export function spawnHitRing(
  state: GameState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  maxLife = 0.28,
  lineWidth = 1.5
): void {
  if (state.hitRings.length > 24) {
    state.hitRings.shift();
  }
  state.hitRings.push({
    x,
    y,
    radius: 3,
    maxRadius,
    color,
    life: 0,
    maxLife,
    lineWidth,
  });
}

export function createInitialGameState(
  bestTimeSeconds: number | null = null,
  autostart = false,
  bossRushBestTimeSeconds: number | null = null,
  bossRushBestSplitsMs: Partial<Record<BossId, number>> = {},
  unlockedAchievements: string[] = []
): GameState {
  const scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y + i * 3,
  }));

  return {
    screenState: autostart ? 'playing' : 'title',
    time: 0,
    elapsedRunTime: 0,
    hitstopTimer: 0,
    timeScale: 1,
    shakeTrauma: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    fadeAlpha: 0,
    cameraX: SANCTUARY_CENTER.x,
    cameraY: SANCTUARY_CENTER.y - 8,
    player: {
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      vx: 0,
      vy: 0,
      aimAngle: -Math.PI / 2,
      facingX: 0,
      facingY: -1,
      hp: 1,
      alive: true,
      animState: 'idle',
      walkCycle: 0,
      rollTimer: 0,
      rollCooldown: 0,
      rollDirX: 0,
      rollDirY: -1,
      rollBuffer: 0,
      invulnTimer: 0,
      shootAnimTimer: 0,
      drawCharge: 0,
      deathTimer: 0,
      squashX: 1,
      squashY: 1,
      stepDistAccum: 0,
      scarfPoints,
      trailGhosts: [],
    },
    arrow: {
      state: 'held',
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      prevX: PLAYER_SPAWN.x,
      prevY: PLAYER_SPAWN.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      speed: 0,
      stuckTimer: 0,
      recallTime: 0,
      chargePower: 0,
      canHitOnReturn: true,
      trail: [],
    },
    bosses: createBosses(),
    activeBossId: null,
    hazards: [],
    nextHazardId: 1,
    particles: createParticlePool(),
    particleCursor: 0,
    decals: [],
    hitRings: [],
    ambientMotes: createAmbientMotes(SANCTUARY_CENTER.x, SANCTUARY_CENTER.y),
    currentBiome: 'sanctuary',
    visitedBiomes: {
      sanctuary: true,
      temple: false,
      forest: false,
      cavern: false,
      ashen: false,
      throne: false,
    },
    zoneBanner: autostart
      ? { biomeId: 'sanctuary', ...BIOME_LABELS.sanctuary, timer: 3.0 }
      : null,
    passageBanner: null,
    sealedPassageHint: null,
    sealedHintCooldown: 0,
    bossBannerVictory: null,
    loreOverlay: null,
    memorialOverlay: null,
    journalOverlayOpen: false,
    bossRushModalOpen: false,
    interactTarget: null,
    interactMemorialBossId: null,
    interactThrone: false,
    interactJournal: false,
    interactBossRush: false,
    interactBell: false,
    memorials: [],
    unlockedPassages: [],
    passageAnims: [],
    watcherFades: {},
    watcherEchoTimer: 0,
    memorialMusicTimer: 0,
    approachIntensity: 0,
    discoveredLoreIds: [],
    deaths: 0,
    defeatedBosses: [],
    endingCompleted: false,
    postGameUnlocked: false,
    lastCheckpoint: { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y },
    lastDefeatBossId: null,
    lastDefeatBossName: null,
    lastDefeatSealsLeft: 0,
    soundQueue: [],
    eclipsePulse: 0,
    victoryDelayTimer: 0,
    deathModalDelayTimer: 0,
    bestTimeSeconds,
    bowDrawSoundPlayed: false,
    bowFullChargePlayed: false,
    bellPulses: {},
    rematchBossId: null,
    bossRush: {
      active: false,
      bossIndex: 0,
      order: [...BOSS_RUSH_ORDER],
      elapsedSeconds: 0,
      stageElapsedSeconds: 0,
      bossSplitsMs: {},
      deaths: 0,
      completed: false,
      transitionTimer: 0,
      pressureTimer: 2.25,
      bestTimeSeconds: bossRushBestTimeSeconds,
      newRecord: false,
      launchedFromMenu: false,
      inTemple: false,
      bestSplitsMs: { ...bossRushBestSplitsMs },
      lastSplitDelta: null,
    },
    recallSoundCooldown: 0,
    worldDrainProgress: 0,
    guidingLight: {
      active: false,
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      alpha: 0,
      phase: 0,
      reappearTimer: 0,
      trail: [],
    },
    trainingDummyHitTimer: 0,
    trainingDummyHits: 0,
    bossFightShotsFired: 0,
    bossFightShotsHit: 0,
    unlockedAchievements: [...unlockedAchievements],
    achievementToast: null,
    tutorial: createInactiveTutorialState(TUTORIAL_SENTINEL_HOME),
  };
}

export function resetForRetry(state: GameState, world: WorldData): void {
  if (state.bossRush.active) {
    enterBossRushStage(state, world, state.bossRush.bossIndex, true);
    return;
  }
  if (state.rematchBossId) {
    startBossRematch(state, world, state.rematchBossId);
    return;
  }
  const spawn = state.lastCheckpoint;
  state.player.x = spawn.x;
  state.player.y = spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.invulnTimer = 0.25;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: spawn.x,
    y: spawn.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = spawn.x;
  state.arrow.y = spawn.y;
  state.arrow.prevX = spawn.x;
  state.arrow.prevY = spawn.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;

  world.sealedBossId = null;
  world.sealedGateProgress = 0;
  world.unlockedPassages = [...state.unlockedPassages];
  state.activeBossId = null;
  state.hazards = [];
  state.hitRings = [];
  const freshBosses = createBosses();
  for (const id of ALL_BOSS_IDS) {
    if (!state.defeatedBosses.includes(id)) {
      state.bosses[id] = freshBosses[id];
    }
  }

  state.hitstopTimer = 0;
  state.shakeTrauma = 0;
  state.flashAlpha = 0;
  state.deathModalDelayTimer = 0;
  state.screenState = 'playing';
  state.cameraX = spawn.x;
  state.cameraY = spawn.y;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.bossFightShotsFired = 0;
  state.bossFightShotsHit = 0;
}

export function returnToTomb(state: GameState, world: WorldData): void {
  const spawn = PLAYER_SPAWN;
  state.player.x = spawn.x;
  state.player.y = spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.aimAngle = -Math.PI / 2;
  state.player.facingX = 0;
  state.player.facingY = -1;
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.invulnTimer = 0.25;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: spawn.x,
    y: spawn.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = spawn.x;
  state.arrow.y = spawn.y;
  state.arrow.prevX = spawn.x;
  state.arrow.prevY = spawn.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;

  // Release any sealed boss arena and reset undefeated bosses while preserving 100% of progress
  if (state.bossRush.active || state.bossRush.completed || state.bossRush.inTemple) {
    state.bossRush.active = false;
    state.bossRush.completed = false;
    state.bossRush.inTemple = false;
    state.bossRush.transitionTimer = 0;
    state.bossRush.launchedFromMenu = false;
    state.bossRushModalOpen = false;
  }
  state.journalOverlayOpen = false;
  state.bossRushModalOpen = false;
  if (state.rematchBossId) {
    state.rematchBossId = null;
  }
  world.sealedBossId = null;
  world.sealedGateProgress = 0;
  world.unlockedPassages = [...state.unlockedPassages];
  state.activeBossId = null;
  state.hazards = [];
  state.hitRings = [];
  const freshBosses = createBosses();
  for (const id of ALL_BOSS_IDS) {
    if (state.defeatedBosses.includes(id)) {
      state.bosses[id].defeated = true;
      state.bosses[id].active = false;
      state.bosses[id].dying = false;
    } else {
      state.bosses[id] = freshBosses[id];
    }
  }

  state.currentBiome = 'sanctuary';
  state.visitedBiomes.sanctuary = true;
  state.lastCheckpoint = { x: spawn.x, y: spawn.y };
  state.hitstopTimer = 0;
  state.shakeTrauma = 0;
  state.flashAlpha = 0;
  state.fadeAlpha = 1;
  state.deathModalDelayTimer = 0;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.bossFightShotsFired = 0;
  state.bossFightShotsHit = 0;
  state.zoneBanner = { biomeId: 'sanctuary', ...BIOME_LABELS.sanctuary, timer: 3.1 };
  state.cameraX = spawn.x;
  state.cameraY = spawn.y - 14;
  state.screenState = 'playing';
}

export function startBossRematch(state: GameState, world: WorldData, bossId: BossId): void {
  const arena = ARENAS[bossId];
  const freshBoss = createBosses()[bossId];
  state.bosses[bossId] = freshBoss;
  freshBoss.active = true;
  freshBoss.introTimer = freshBoss.introDuration;
  freshBoss.state = 'intro';

  // Place player safely inside the arena on the entrance side facing the boss
  const trig = arena.entryTrigger;
  let px = arena.center.x;
  let py = arena.center.y;
  if (arena.gateSide === 'south') {
    py = trig.y + trig.h - 10;
  } else if (arena.gateSide === 'north') {
    py = trig.y + 10;
  } else if (arena.gateSide === 'east') {
    px = trig.x + trig.w - 10;
  } else {
    px = trig.x + 10;
  }

  world.unlockedPassages = [...state.unlockedPassages];
  world.sealedBossId = bossId;
  world.sealedGateProgress = 1;

  const safePos = resolveCircleWorldCollision(world, px, py, PLAYER_RADIUS);
  const aim = Math.atan2(freshBoss.y - safePos.y, freshBoss.x - safePos.x);

  state.player.x = safePos.x;
  state.player.y = safePos.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.aimAngle = aim;
  state.player.facingX = Math.cos(aim);
  state.player.facingY = Math.sin(aim);
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.invulnTimer = 0.4;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: safePos.x,
    y: safePos.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = safePos.x;
  state.arrow.y = safePos.y;
  state.arrow.prevX = safePos.x;
  state.arrow.prevY = safePos.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;
  state.arrow.recallChimedBells = [];

  state.activeBossId = bossId;
  state.rematchBossId = bossId;
  state.bossFightShotsFired = 0;
  state.bossFightShotsHit = 0;
  state.hazards = [];
  state.hitRings = [];
  state.memorialOverlay = null;
  state.journalOverlayOpen = false;
  state.bossRushModalOpen = false;
  state.loreOverlay = null;
  state.zoneBanner = null;
  state.bossBannerVictory = null;
  state.currentBiome = arena.biome;
  state.visitedBiomes[arena.biome] = true;
  state.lastCheckpoint = { ...arena.spawnPos };
  state.hitstopTimer = 0;
  state.shakeTrauma = 0.55;
  state.flashAlpha = 0.25;
  state.flashColor = '#fff4d6';
  state.fadeAlpha = 0;
  state.deathModalDelayTimer = 0;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.cameraX = safePos.x * 0.62 + freshBoss.x * 0.38;
  state.cameraY = safePos.y * 0.62 + freshBoss.y * 0.38;
  state.screenState = 'playing';
  state.soundQueue.push({ type: 'gate_close', intensity: 0.9 });
  state.soundQueue.push({ type: 'boss_roar', intensity: 1 });
}

export function enterBossRushStage(
  state: GameState,
  world: WorldData,
  index: number,
  isRetry = false
): void {
  const clampedIdx = clamp(index, 0, state.bossRush.order.length - 1);
  const bossId = state.bossRush.order[clampedIdx];
  const arena = ARENAS[bossId];
  const freshBoss = createBosses()[bossId];
  // Awakened Boss Rush reinforcement: Tier 1 & agile Tier 2 bosses gain +1 seal so they showcase full amplified skill patterns
  if (
    freshBoss.tier === 1 ||
    bossId === 'choir' ||
    bossId === 'leviathan' ||
    bossId === 'oracle'
  ) {
    freshBoss.maxSeals = Math.min(3, freshBoss.maxSeals + 1);
    freshBoss.sealsRemaining = freshBoss.maxSeals;
  }
  state.bosses[bossId] = freshBoss;
  freshBoss.active = true;
  freshBoss.introTimer = freshBoss.introDuration * 0.85;
  freshBoss.state = 'intro';

  const trig = arena.entryTrigger;
  let px = arena.center.x;
  let py = arena.center.y;
  if (arena.gateSide === 'south') {
    py = trig.y + trig.h - 10;
  } else if (arena.gateSide === 'north') {
    py = trig.y + 10;
  } else if (arena.gateSide === 'east') {
    px = trig.x + trig.w - 10;
  } else {
    px = trig.x + 10;
  }

  world.unlockedPassages = [...state.unlockedPassages];
  world.sealedBossId = bossId;
  world.sealedGateProgress = 1;

  const safePos = resolveCircleWorldCollision(world, px, py, PLAYER_RADIUS);
  const aim = Math.atan2(freshBoss.y - safePos.y, freshBoss.x - safePos.x);

  state.player.x = safePos.x;
  state.player.y = safePos.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.aimAngle = aim;
  state.player.facingX = Math.cos(aim);
  state.player.facingY = Math.sin(aim);
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.invulnTimer = 0.45;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: safePos.x,
    y: safePos.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = safePos.x;
  state.arrow.y = safePos.y;
  state.arrow.prevX = safePos.x;
  state.arrow.prevY = safePos.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;
  state.arrow.recallChimedBells = [];

  state.bossRush.bossIndex = clampedIdx;
  if (!isRetry) {
    state.bossRush.stageElapsedSeconds = 0;
  }
  state.bossRush.transitionTimer = 0;
  state.bossRush.pressureTimer = 1.45;
  state.guidingLight.active = false;
  state.guidingLight.alpha = 0;
  state.guidingLight.trail = [];
  state.activeBossId = bossId;
  state.rematchBossId = null;
  state.bossFightShotsFired = 0;
  state.bossFightShotsHit = 0;
  state.hazards = [];
  state.hitRings = [];
  state.memorialOverlay = null;
  state.journalOverlayOpen = false;
  state.bossRushModalOpen = false;
  state.loreOverlay = null;
  state.zoneBanner = null;
  state.bossBannerVictory = null;
  state.currentBiome = arena.biome;
  state.visitedBiomes[arena.biome] = true;
  state.lastCheckpoint = { ...arena.spawnPos };
  state.hitstopTimer = 0;
  state.shakeTrauma = 0.58;
  state.flashAlpha = 0.28;
  state.flashColor = '#ffdf9e';
  state.fadeAlpha = 0;
  state.deathModalDelayTimer = 0;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.cameraX = safePos.x * 0.62 + freshBoss.x * 0.38;
  state.cameraY = safePos.y * 0.62 + freshBoss.y * 0.38;
  state.screenState = 'playing';
  state.soundQueue.push({ type: 'gate_close', intensity: 0.95 });
  state.soundQueue.push({ type: 'boss_roar', intensity: 1 });
}

export function enterBossRushTemple(
  state: GameState,
  world: WorldData,
  launchedFromMenu = true
): void {
  const spawn = BOSS_RUSH_TEMPLE_SPAWN;
  world.sealedBossId = null;
  world.sealedGateProgress = 0;
  world.unlockedPassages = [...state.unlockedPassages];

  state.player.x = spawn.x;
  state.player.y = spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.aimAngle = -Math.PI / 2;
  state.player.facingX = 0;
  state.player.facingY = -1;
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.invulnTimer = 0;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: spawn.x,
    y: spawn.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = spawn.x;
  state.arrow.y = spawn.y;
  state.arrow.prevX = spawn.x;
  state.arrow.prevY = spawn.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;
  state.arrow.recallChimedBells = [];

  state.bossRush.active = false;
  state.bossRush.inTemple = true;
  state.bossRush.bossIndex = 0;
  state.bossRush.order = [...BOSS_RUSH_ORDER];
  state.bossRush.elapsedSeconds = 0;
  state.bossRush.stageElapsedSeconds = 0;
  state.bossRush.bossSplitsMs = {};
  state.bossRush.deaths = 0;
  state.bossRush.completed = false;
  state.bossRush.newRecord = false;
  state.bossRush.transitionTimer = 0;
  state.bossRush.pressureTimer = 2.25;
  state.bossRush.launchedFromMenu = launchedFromMenu;
  state.bossRush.lastSplitDelta = null;

  state.guidingLight.active = false;
  state.guidingLight.alpha = 0;
  state.guidingLight.trail = [];
  state.worldDrainProgress = 0;
  state.activeBossId = null;
  state.rematchBossId = null;
  state.hazards = [];
  state.hitRings = [];
  state.memorialOverlay = null;
  state.journalOverlayOpen = false;
  state.bossRushModalOpen = false;
  state.loreOverlay = null;
  state.bossBannerVictory = null;
  state.currentBiome = 'sanctuary';
  state.visitedBiomes.sanctuary = true;
  state.lastCheckpoint = { x: spawn.x, y: spawn.y };
  state.hitstopTimer = 0;
  state.shakeTrauma = 0;
  state.flashAlpha = 0;
  state.fadeAlpha = 0.7;
  state.deathModalDelayTimer = 0;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.ambientMotes = createAmbientMotes(BOSS_RUSH_TEMPLE_CENTER.x, BOSS_RUSH_TEMPLE_CENTER.y);
  state.zoneBanner = {
    biomeId: 'sanctuary',
    name: '__boss_rush_temple__',
    subtitle: '__boss_rush_temple__',
    timer: 3.1,
  };
  state.cameraX = BOSS_RUSH_TEMPLE_CENTER.x;
  state.cameraY = BOSS_RUSH_TEMPLE_CENTER.y;
  state.screenState = 'playing';
}

export function enterCombatTutorial(
  state: GameState,
  world: WorldData,
  mode: TutorialMode
): void {
  const savedSnapshot: TutorialReturnSnapshot | null =
    mode === 'bell-replay'
      ? {
          playerPos: { x: state.player.x, y: state.player.y },
          defeatedBosses: [...state.defeatedBosses],
          unlockedPassages: [...state.unlockedPassages],
          discoveredLoreIds: [...state.discoveredLoreIds],
          deaths: state.deaths,
          elapsedSeconds: state.elapsedRunTime,
          lastCheckpoint: { ...state.lastCheckpoint },
        }
      : null;

  const spawn = TUTORIAL_PLAYER_SPAWN;
  world.sealedBossId = null;
  world.sealedGateProgress = 0;

  state.activeBossId = null;
  state.rematchBossId = null;
  state.bossRush.active = false;
  state.bossRush.inTemple = false;
  state.bossRushModalOpen = false;
  state.journalOverlayOpen = false;
  state.memorialOverlay = null;
  state.loreOverlay = null;
  state.passageBanner = null;
  state.sealedPassageHint = null;
  state.bossBannerVictory = null;
  state.interactTarget = null;
  state.interactMemorialBossId = null;
  state.interactThrone = false;
  state.interactJournal = false;
  state.interactBossRush = false;
  state.interactBell = false;

  state.player.x = spawn.x;
  state.player.y = spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.aimAngle = -Math.PI / 2;
  state.player.facingX = 0;
  state.player.facingY = -1;
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.rollBuffer = 0;
  state.player.invulnTimer = 0.4;
  state.player.drawCharge = 0;
  state.player.deathTimer = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: spawn.x,
    y: spawn.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = spawn.x;
  state.arrow.y = spawn.y;
  state.arrow.prevX = spawn.x;
  state.arrow.prevY = spawn.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;
  state.arrow.canHitOnReturn = true;
  state.arrow.recallChimedBells = [];

  state.hazards = [];
  state.hitRings = [];
  state.decals = [];
  for (let i = 0; i < state.particles.length; i++) {
    state.particles[i].active = false;
  }

  state.currentBiome = 'sanctuary';
  state.hitstopTimer = 0;
  state.shakeTrauma = 0;
  state.flashAlpha = 0;
  state.fadeAlpha = 0.72;
  state.deathModalDelayTimer = 0;
  state.bowDrawSoundPlayed = false;
  state.bowFullChargePlayed = false;
  state.guidingLight.active = false;
  state.guidingLight.alpha = 0;
  state.guidingLight.trail = [];
  state.ambientMotes = createAmbientMotes(TUTORIAL_ARENA_CENTER.x, TUTORIAL_ARENA_CENTER.y);

  state.tutorial = createActiveTutorialState(mode, TUTORIAL_SENTINEL_HOME, savedSnapshot);
  state.zoneBanner = {
    biomeId: 'sanctuary',
    name: '__combat_tutorial__',
    subtitle: '__combat_tutorial__',
    timer: 2.9,
  };
  state.cameraX = TUTORIAL_ARENA_CENTER.x;
  state.cameraY = TUTORIAL_ARENA_CENTER.y;
  state.screenState = 'playing';
}

export function exitCombatTutorial(
  state: GameState,
  world: WorldData,
  persistCompletion = true
): void {
  if (persistCompletion) {
    markTutorialCompleted();
  }
  const snap = state.tutorial.savedSnapshot;
  const wasReplay = state.tutorial.mode === 'bell-replay' && snap !== null;
  state.tutorial = createInactiveTutorialState(TUTORIAL_SENTINEL_HOME);

  const targetPos = wasReplay
    ? { x: snap.playerPos.x, y: snap.playerPos.y + 8 }
    : { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y };
  const resolved = resolveCircleWorldCollision(world, targetPos.x, targetPos.y, PLAYER_RADIUS);

  world.sealedBossId = null;
  world.sealedGateProgress = 0;
  if (wasReplay) {
    state.defeatedBosses = [...snap.defeatedBosses];
    state.unlockedPassages = [...snap.unlockedPassages];
    world.unlockedPassages = [...snap.unlockedPassages];
    state.discoveredLoreIds = [...snap.discoveredLoreIds];
    state.deaths = snap.deaths;
    state.elapsedRunTime = snap.elapsedSeconds;
    state.lastCheckpoint = { ...snap.lastCheckpoint };
  } else {
    state.deaths = 0;
    state.elapsedRunTime = 0;
    state.lastCheckpoint = { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y };
  }

  state.player.x = resolved.x;
  state.player.y = resolved.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hp = 1;
  state.player.alive = true;
  state.player.animState = 'idle';
  state.player.aimAngle = -Math.PI / 2;
  state.player.facingX = 0;
  state.player.facingY = -1;
  state.player.rollTimer = 0;
  state.player.rollCooldown = 0;
  state.player.rollBuffer = 0;
  state.player.invulnTimer = 0.45;
  state.player.drawCharge = 0;
  state.player.trailGhosts = [];
  state.player.scarfPoints = Array.from({ length: 4 }, (_, i) => ({
    x: resolved.x,
    y: resolved.y + i * 3,
  }));

  state.arrow.state = 'held';
  state.arrow.x = resolved.x;
  state.arrow.y = resolved.y;
  state.arrow.prevX = resolved.x;
  state.arrow.prevY = resolved.y;
  state.arrow.vx = 0;
  state.arrow.vy = 0;
  state.arrow.trail = [];
  state.arrow.embeddedIn = undefined;
  state.arrow.canHitOnReturn = true;
  state.arrow.recallChimedBells = [];

  state.hazards = [];
  state.hitRings = [];
  state.decals = [];
  for (let i = 0; i < state.particles.length; i++) {
    state.particles[i].active = false;
  }

  state.activeBossId = null;
  state.interactBell = false;
  state.currentBiome = 'sanctuary';
  state.fadeAlpha = 0.72;
  state.flashAlpha = 0;
  state.shakeTrauma = 0;
  state.ambientMotes = createAmbientMotes(SANCTUARY_CENTER.x, SANCTUARY_CENTER.y);
  state.cameraX = SANCTUARY_CENTER.x;
  state.cameraY = SANCTUARY_CENTER.y;
  state.zoneBanner = {
    biomeId: 'sanctuary',
    ...BIOME_LABELS.sanctuary,
    timer: 3.0,
  };
  state.screenState = 'playing';
}

export function startBossRush(
  state: GameState,
  world: WorldData,
  launchedFromMenu = false
): void {
  state.bossRush.active = true;
  state.bossRush.inTemple = false;
  state.bossRush.bossIndex = 0;
  state.bossRush.order = [...BOSS_RUSH_ORDER];
  state.bossRush.elapsedSeconds = 0;
  state.bossRush.stageElapsedSeconds = 0;
  state.bossRush.bossSplitsMs = {};
  state.bossRush.deaths = 0;
  state.bossRush.completed = false;
  state.bossRush.newRecord = false;
  state.bossRush.transitionTimer = 0;
  state.bossRush.pressureTimer = 2.25;
  state.bossRush.launchedFromMenu = launchedFromMenu;
  state.bossRush.lastSplitDelta = null;
  state.guidingLight.active = false;
  state.guidingLight.alpha = 0;
  state.guidingLight.trail = [];
  state.rematchBossId = null;
  enterBossRushStage(state, world, 0, false);
}

export function resetFullRun(state: GameState, world: WorldData): GameState {
  world.sealedBossId = null;
  world.sealedGateProgress = 0;
  world.unlockedPassages = [];
  const next = createInitialGameState(
    state.bestTimeSeconds,
    true,
    state.bossRush.bestTimeSeconds,
    state.bossRush.bestSplitsMs,
    state.unlockedAchievements
  );
  next.postGameUnlocked = state.postGameUnlocked || state.endingCompleted;
  return next;
}

export function killPlayer(state: GameState, sourceBossId?: BossId): void {
  if (!state.player.alive) return;
  // Tutorial combat uses a non-lethal safety shield so new players learn dodging without Game Over interruptions
  if (state.tutorial.active) {
    if (state.player.invulnTimer > 0) return;
    state.player.invulnTimer = 1.25;
    state.tutorial.hitFeedbackTimer = 2.4;
    state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.42);
    state.flashAlpha = 0.34;
    state.flashColor = '#e05a68';
    state.soundQueue.push({ type: 'arrow_deflect', intensity: 0.9 });
    spawnHitRing(state, state.player.x, state.player.y, 26, '#ff9aa6', 0.36, 1.8);
    spawnParticles(state, state.player.x, state.player.y, 12, '#ffe599', 25, 85, 0.45, 2, true);
    return;
  }
  state.player.hp = 0;
  state.player.alive = false;
  state.player.animState = 'dead';
  state.player.deathTimer = 0;
  if (state.bossRush.active) {
    state.bossRush.deaths += 1;
  } else if (!state.rematchBossId) {
    state.deaths += 1;
  }
  state.hitstopTimer = 0.08;
  state.shakeTrauma = 1;
  state.flashAlpha = 0.65;
  state.flashColor = '#ff384c';
  state.deathModalDelayTimer = 1.15;
  if (sourceBossId && state.bosses[sourceBossId]) {
    state.lastDefeatBossId = sourceBossId;
    state.lastDefeatBossName = state.bosses[sourceBossId].name;
    state.lastDefeatSealsLeft = state.bosses[sourceBossId].sealsRemaining;
    state.lastCheckpoint = { ...ARENAS[sourceBossId].spawnPos };
  } else if (state.activeBossId) {
    state.lastDefeatBossId = state.activeBossId;
    state.lastDefeatBossName = state.bosses[state.activeBossId].name;
    state.lastDefeatSealsLeft = state.bosses[state.activeBossId].sealsRemaining;
    state.lastCheckpoint = { ...ARENAS[state.activeBossId].spawnPos };
  } else {
    state.lastDefeatBossId = null;
    state.lastDefeatBossName = null;
    state.lastDefeatSealsLeft = 0;
  }
  state.soundQueue.push({ type: 'player_die', intensity: 1 });
  spawnParticles(state, state.player.x, state.player.y, 26, '#e8dcc8', 35, 130, 0.75, 2, true);
  spawnParticles(state, state.player.x, state.player.y, 14, '#c7384d', 25, 105, 0.6, 2, false);
}

export function stepGameState(
  state: GameState,
  world: WorldData,
  input: InputState,
  rawDt: number
): void {
  const dt = Math.min(rawDt, 0.05);
  state.time += dt;
  state.eclipsePulse = Math.sin(state.time * 1.4) * 0.5 + 0.5;
  state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.4);
  state.fadeAlpha = Math.max(0, state.fadeAlpha - dt * 1.8);
  state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 2.1);
  state.recallSoundCooldown = Math.max(0, state.recallSoundCooldown - dt);
  state.trainingDummyHitTimer = Math.max(0, state.trainingDummyHitTimer - dt);
  if (state.bossRush.lastSplitDelta) {
    state.bossRush.lastSplitDelta.timer -= dt;
    if (state.bossRush.lastSplitDelta.timer <= 0) {
      state.bossRush.lastSplitDelta = null;
    }
  }
  if (state.achievementToast) {
    state.achievementToast.timer -= dt;
    if (state.achievementToast.timer <= 0) {
      state.achievementToast = null;
    }
  }

  // Keep world passage state synchronized with game state
  world.unlockedPassages = state.unlockedPassages;

  stepAmbientMotes(state, dt);
  stepParticles(state, dt);
  BossUnlockManager.stepUnlockAnimations(state.passageAnims, dt);

  for (const key of Object.keys(state.bellPulses)) {
    state.bellPulses[key] = Math.max(0, state.bellPulses[key] - dt * 1.15);
    if (state.bellPulses[key] <= 0.005) {
      delete state.bellPulses[key];
    }
  }

  for (let i = state.hitRings.length - 1; i >= 0; i--) {
    const r = state.hitRings[i];
    r.life += dt;
    if (r.life >= r.maxLife) {
      state.hitRings.splice(i, 1);
      continue;
    }
    const t = r.life / r.maxLife;
    r.radius = 3 + (r.maxRadius - 3) * (1 - Math.pow(1 - t, 2.2));
  }

  if (state.screenState === 'title') {
    state.cameraX = SANCTUARY_CENTER.x + Math.sin(state.time * 0.22) * 16;
    state.cameraY = SANCTUARY_CENTER.y - 34 + Math.cos(state.time * 0.16) * 6;
    return;
  }

  if (
    state.screenState === 'paused' ||
    state.screenState === 'victory' ||
    state.screenState === 'gameover' ||
    state.screenState === 'ending'
  ) {
    return;
  }

  if (state.memorialOverlay || state.journalOverlayOpen || state.bossRushModalOpen) {
    stepMemorials(state, dt);
    return;
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  if (state.bossRush.active) {
    if (state.bossRush.transitionTimer > 0) {
      state.bossRush.transitionTimer -= dt;
      if (state.bossRush.transitionTimer <= 0) {
        enterBossRushStage(state, world, state.bossRush.bossIndex + 1, false);
      }
    } else if (state.player.alive) {
      const currentBoss = state.activeBossId ? state.bosses[state.activeBossId] : null;
      if (!currentBoss || (!currentBoss.dying && currentBoss.introTimer <= 0)) {
        state.bossRush.elapsedSeconds += dt;
        state.bossRush.stageElapsedSeconds += dt;
      }
    }
  } else if (!state.loreOverlay && !state.rematchBossId && !state.bossRush.inTemple && !state.tutorial.active) {
    state.elapsedRunTime += dt;
  }

  if (!state.player.alive) {
    state.player.deathTimer += dt;
    state.fadeAlpha = clamp(state.player.deathTimer * 0.62, 0, 0.58);
    if (state.player.deathTimer < 0.88 && Math.random() < dt * 26) {
      spawnParticles(
        state,
        state.player.x + (Math.random() - 0.5) * 10,
        state.player.y - Math.random() * 10,
        1,
        Math.random() > 0.35 ? '#cfc4b4' : '#7b3340',
        8,
        28,
        0.75,
        1.5,
        true
      );
    }
    state.deathModalDelayTimer -= dt;
    if (state.deathModalDelayTimer <= 0) {
      state.fadeAlpha = 0;
      state.screenState = 'gameover';
    }
    return;
  }

  if (state.zoneBanner) {
    state.zoneBanner.timer -= dt;
    if (state.zoneBanner.timer <= 0) state.zoneBanner = null;
  }
  if (state.passageBanner) {
    state.passageBanner.timer -= dt;
    if (state.passageBanner.timer <= 0) state.passageBanner = null;
  }
  if (state.sealedPassageHint) {
    state.sealedPassageHint.timer -= dt;
    if (state.sealedPassageHint.timer <= 0) state.sealedPassageHint = null;
  }
  if (state.sealedHintCooldown > 0) {
    state.sealedHintCooldown = Math.max(0, state.sealedHintCooldown - dt);
  }
  if (state.bossBannerVictory) {
    state.bossBannerVictory.timer -= dt;
    if (state.bossBannerVictory.timer <= 0) state.bossBannerVictory = null;
  }
  if (state.loreOverlay) {
    state.loreOverlay.timer -= dt;
    if (state.loreOverlay.timer <= 0) state.loreOverlay = null;
  }
  if (state.watcherEchoTimer > 0) {
    state.watcherEchoTimer = Math.max(0, state.watcherEchoTimer - dt);
  }
  if (state.memorialMusicTimer > 0) {
    state.memorialMusicTimer = Math.max(0, state.memorialMusicTimer - dt);
  }

  stepMemorials(state, dt);
  stepPlayer(state, world, input, dt);
  stepArrow(state, world, input, dt);
  stepWorldTriggers(state, world, input, dt);
  stepWorldDrainAndGuidingLight(state, dt);

  if (world.sealedBossId) {
    world.sealedGateProgress = Math.min(1, world.sealedGateProgress + dt * 4.5);
  } else {
    world.sealedGateProgress = 0;
  }

  if (state.activeBossId) {
    const boss = state.bosses[state.activeBossId];
    stepBossAI(state, boss, dt);
    if (boss.defeated && world.sealedBossId === boss.id) {
      world.sealedBossId = null;
      world.sealedGateProgress = 0;
    }
    if (
      boss.active &&
      !boss.dying &&
      !boss.defeated &&
      boss.introTimer <= 0 &&
      boss.submerged < 0.55 &&
      state.player.invulnTimer <= 0
    ) {
      if (circlesOverlap(state.player.x, state.player.y, PLAYER_RADIUS, boss.x, boss.y, boss.radius - 5)) {
        killPlayer(state, boss.id);
      }
    }
  }

  if (state.tutorial.active) {
    stepCombatTutorial(state, world, dt);
  }

  stepHazards(state, dt);

  const aimOffsetX = input.stickAimActive
    ? clamp(Math.cos(state.player.aimAngle) * 16, -20, 20)
    : input.hasMouseMoved
      ? clamp((input.mouseWorldX - state.player.x) * 0.12, -26, 26)
      : 0;
  const aimOffsetY = input.stickAimActive
    ? clamp(Math.sin(state.player.aimAngle) * 12, -14, 14)
    : input.hasMouseMoved
      ? clamp((input.mouseWorldY - state.player.y) * 0.12, -18, 18)
      : 0;
  let camTargetX = state.player.x + aimOffsetX;
  let camTargetY = state.player.y + aimOffsetY;

  if (state.tutorial.active && state.tutorial.sentinel.alive) {
    camTargetX = state.player.x * 0.6 + state.tutorial.sentinel.x * 0.4;
    camTargetY = state.player.y * 0.54 + state.tutorial.sentinel.y * 0.46 - 12;
  } else if (state.activeBossId) {
    const boss = state.bosses[state.activeBossId];
    if (!boss.defeated) {
      camTargetX = state.player.x * 0.62 + boss.x * 0.38;
      camTargetY = state.player.y * 0.62 + boss.y * 0.38;
    }
  }

  state.cameraX = damp(state.cameraX, camTargetX, 7.5, dt);
  state.cameraY = damp(state.cameraY, camTargetY, 7.5, dt);

  for (let i = 0; i < state.ambientMotes.length; i++) {
    const m = state.ambientMotes[i];
    if (m.x < state.cameraX - 280) m.x += 560;
    if (m.x > state.cameraX + 280) m.x -= 560;
    if (m.y < state.cameraY - 170) m.y += 340;
    if (m.y > state.cameraY + 170) m.y -= 340;
  }
}

function stepPlayer(state: GameState, world: WorldData, input: InputState, dt: number): void {
  const p = state.player;
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.rollCooldown = Math.max(0, p.rollCooldown - dt);
  p.shootAnimTimer = Math.max(0, p.shootAnimTimer - dt);
  p.squashX = damp(p.squashX, 1, 12, dt);
  p.squashY = damp(p.squashY, 1, 12, dt);

  for (let i = p.trailGhosts.length - 1; i >= 0; i--) {
    p.trailGhosts[i].alpha -= dt * 4.5;
    if (p.trailGhosts[i].alpha <= 0) p.trailGhosts.splice(i, 1);
  }

  let moveX = 0;
  let moveY = 0;
  const analogMag = Math.hypot(input.moveX ?? 0, input.moveY ?? 0);
  if (analogMag > 0.01) {
    const clampedMag = Math.min(1, analogMag);
    moveX = ((input.moveX ?? 0) / analogMag) * clampedMag;
    moveY = ((input.moveY ?? 0) / analogMag) * clampedMag;
  } else {
    let ix = 0;
    let iy = 0;
    if (input.left) ix -= 1;
    if (input.right) ix += 1;
    if (input.up) iy -= 1;
    if (input.down) iy += 1;
    const norm = normalize(ix, iy);
    moveX = norm.x;
    moveY = norm.y;
  }
  const moveDir = { x: moveX, y: moveY };

  const hasStickAim =
    (input.stickAimActive || input.shootJustReleased) &&
    typeof input.stickAimAngle === 'number' &&
    Number.isFinite(input.stickAimAngle);

  if (hasStickAim) {
    p.aimAngle = input.stickAimAngle!;
  } else if (input.hasMouseMoved) {
    const dx = input.mouseWorldX - p.x;
    const dy = input.mouseWorldY - p.y;
    if (dx * dx + dy * dy > 4) {
      p.aimAngle = Math.atan2(dy, dx);
    }
  } else if (
    (moveDir.x !== 0 || moveDir.y !== 0) &&
    state.arrow.state !== 'charging' &&
    p.shootAnimTimer <= 0
  ) {
    p.aimAngle = Math.atan2(moveDir.y, moveDir.x);
  }
  p.facingX = Math.cos(p.aimAngle);
  p.facingY = Math.sin(p.aimAngle);

  if (input.rollJustPressed) {
    // Only buffer a new dash press when not already mid-roll and near/past cooldown end,
    // preventing accidental chained dashes while keeping single-press timing crisp.
    if (p.rollTimer <= 0 && p.rollCooldown <= PLAYER_ROLL_BUFFER_WINDOW + 0.02) {
      p.rollBuffer = PLAYER_ROLL_BUFFER_WINDOW;
    }
  } else {
    p.rollBuffer = Math.max(0, p.rollBuffer - dt);
  }

  if (p.rollBuffer > 0 && p.rollTimer <= 0 && p.rollCooldown <= 0) {
    p.rollBuffer = 0;
    p.rollTimer = PLAYER_ROLL_DURATION;
    p.rollCooldown = PLAYER_ROLL_DURATION + PLAYER_ROLL_COOLDOWN;
    p.invulnTimer = PLAYER_ROLL_DURATION + 0.04;
    if (moveDir.x !== 0 || moveDir.y !== 0) {
      p.rollDirX = moveDir.x;
      p.rollDirY = moveDir.y;
    } else {
      p.rollDirX = p.facingX;
      p.rollDirY = p.facingY;
    }
    p.drawCharge = 0;
    if (state.arrow.state === 'charging') {
      state.arrow.state = 'held';
    }
    p.squashX = 1.24;
    p.squashY = 0.78;
    state.soundQueue.push({ type: 'roll', intensity: 1 });
    spawnParticles(state, p.x, p.y + 4, 8, '#a6bab2', 20, 56, 0.36, 2, false);
    spawnHitRing(state, p.x, p.y + 4, 15, '#c6d6cf', 0.24, 1.2);
    if (state.tutorial.active && recordTutorialDodge(state.tutorial)) {
      state.soundQueue.push({ type: 'lore_chime', intensity: 0.9 });
      spawnHitRing(state, state.tutorial.sentinel.x, state.tutorial.sentinel.y, 34, '#ffe599', 0.45, 2.0);
    }
  }

  if (p.rollTimer > 0) {
    p.rollTimer -= dt;
    p.vx = p.rollDirX * PLAYER_ROLL_SPEED;
    p.vy = p.rollDirY * PLAYER_ROLL_SPEED;
    p.animState = 'roll';
    if (Math.random() < dt * 32) {
      p.trailGhosts.push({ x: p.x, y: p.y, alpha: 0.45, aimAngle: p.aimAngle });
    }
  } else {
    const isDrawing = state.arrow.state === 'charging';
    const targetSpeed = isDrawing ? PLAYER_AIM_SPEED : PLAYER_MOVE_SPEED;
    p.vx = damp(p.vx, moveDir.x * targetSpeed, 18, dt);
    p.vy = damp(p.vy, moveDir.y * targetSpeed, 18, dt);

    const speed = Math.hypot(p.vx, p.vy);
    if (p.shootAnimTimer > 0) {
      p.animState = 'shoot';
    } else if (isDrawing) {
      p.animState = 'aim';
    } else if (speed > 75) {
      p.animState = 'run';
    } else if (speed > 10) {
      p.animState = 'walk';
    } else {
      p.animState = 'idle';
    }

    if (speed > 12) {
      p.walkCycle += speed * dt * 0.14;
      p.stepDistAccum += speed * dt;
      if (p.stepDistAccum >= 26) {
        p.stepDistAccum = 0;
        const stepType =
          state.currentBiome === 'forest'
            ? 'step_forest'
            : state.currentBiome === 'cavern'
              ? 'step_water'
              : state.currentBiome === 'ashen'
                ? 'step_ash'
                : 'step_stone';
        state.soundQueue.push({ type: stepType, intensity: 0.7 });
      }
    }
  }

  // Sub-step player displacement (max 3px per substep) so high-speed dashes
  // can never tunnel through sealed arena gates, walls, or tight corners.
  const totalDx = p.vx * dt;
  const totalDy = p.vy * dt;
  const moveDist = Math.hypot(totalDx, totalDy);
  const substeps = Math.max(1, Math.ceil(moveDist / 3));
  const stepDx = totalDx / substeps;
  const stepDy = totalDy / substeps;
  let curX = p.x;
  let curY = p.y;
  for (let s = 0; s < substeps; s++) {
    const resolved = resolveCircleWorldCollision(
      world,
      curX + stepDx,
      curY + stepDy,
      PLAYER_RADIUS
    );
    curX = resolved.x;
    curY = resolved.y;
  }
  const movedActual = Math.hypot(curX - p.x, curY - p.y);
  p.x = curX;
  p.y = curY;
  if (state.tutorial.active && advanceTutorialMovement(state.tutorial, movedActual)) {
    state.soundQueue.push({ type: 'lore_chime', intensity: 0.85 });
  }

  p.scarfPoints[0].x = p.x - p.facingX * 2;
  p.scarfPoints[0].y = p.y - 4;
  for (let i = 1; i < p.scarfPoints.length; i++) {
    const prev = p.scarfPoints[i - 1];
    const curr = p.scarfPoints[i];
    const windX = Math.sin(state.time * 2.4 + i) * 1.1;
    const dx = curr.x - prev.x + windX * dt * 6;
    const dy = curr.y - prev.y + 1.2 * dt * 6;
    const d = Math.max(Math.hypot(dx, dy), 0.001);
    curr.x = prev.x + (dx / d) * Math.min(d, 3.2);
    curr.y = prev.y + (dy / d) * Math.min(d, 3.2);
  }
}

function stepArrow(state: GameState, world: WorldData, input: InputState, dt: number): void {
  const p = state.player;
  const a = state.arrow;
  a.prevX = a.x;
  a.prevY = a.y;

  for (let i = a.trail.length - 1; i >= 0; i--) {
    a.trail[i].alpha -= dt * 4.2;
    if (a.trail[i].alpha <= 0) a.trail.splice(i, 1);
  }

  if (a.state === 'held') {
    a.x = p.x + Math.cos(p.aimAngle) * 8;
    a.y = p.y - 3 + Math.sin(p.aimAngle) * 8;
    a.angle = p.aimAngle;
    state.bowDrawSoundPlayed = false;
    state.bowFullChargePlayed = false;

    if ((input.shootJustPressed || input.shootHeld) && p.rollTimer <= 0) {
      a.state = 'charging';
      p.drawCharge = 0.05;
      if (!state.bowDrawSoundPlayed) {
        state.bowDrawSoundPlayed = true;
        state.soundQueue.push({ type: 'bow_draw', intensity: 0.7 });
      }
    }
    return;
  }

  if (a.state === 'charging') {
    a.angle = p.aimAngle;
    a.x = p.x + Math.cos(p.aimAngle) * (8 - p.drawCharge * 4);
    a.y = p.y - 3 + Math.sin(p.aimAngle) * (8 - p.drawCharge * 4);
    p.drawCharge = clamp(p.drawCharge + dt * 1.9, 0, 1);

    if (p.drawCharge >= 0.98 && !state.bowFullChargePlayed) {
      state.bowFullChargePlayed = true;
      state.soundQueue.push({ type: 'bow_full_charge', intensity: 0.9 });
      const tipX = p.x + Math.cos(p.aimAngle) * 10;
      const tipY = p.y - 3 + Math.sin(p.aimAngle) * 10;
      spawnHitRing(state, tipX, tipY, 15, '#fff0b3', 0.24, 1.3);
      spawnParticles(state, tipX, tipY, 6, '#ffe599', 18, 52, 0.28, 1.5, true);
    }

    if (input.shootJustReleased || !input.shootHeld) {
      const power = clamp(p.drawCharge, 0.25, 1);
      const speed = ARROW_MIN_SPEED + (ARROW_MAX_SPEED - ARROW_MIN_SPEED) * power;
      a.state = 'flying';
      a.chargePower = power;
      a.speed = speed;
      a.angle = p.aimAngle;
      a.x = p.x + Math.cos(p.aimAngle) * 10;
      a.y = p.y - 2 + Math.sin(p.aimAngle) * 10;
      a.prevX = p.x;
      a.prevY = p.y - 2;
      a.vx = Math.cos(p.aimAngle) * speed;
      a.vy = Math.sin(p.aimAngle) * speed;
      a.embeddedIn = undefined;
      a.recallChimedBells = [];
      a.canHitOnReturn = true;
      if (state.activeBossId !== null) {
        state.bossFightShotsFired += 1;
      }
      p.drawCharge = 0;
      state.bowFullChargePlayed = false;
      p.shootAnimTimer = 0.14;
      p.squashX = 0.86;
      p.squashY = 1.15;
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.12 + power * 0.1);
      state.soundQueue.push({ type: 'bow_shoot', intensity: 0.8 + power * 0.2 });
      spawnParticles(state, a.x, a.y, 6, '#ffe5a3', 30, 85, 0.25, 1, true);
    }
    return;
  }

  if ((a.state === 'flying' || a.state === 'stuck') && input.recallHeld) {
    a.state = 'returning';
    a.recallTime = 0;
    a.embeddedIn = undefined;
    a.recallChimedBells = [];
    if (state.recallSoundCooldown <= 0) {
      state.recallSoundCooldown = 0.35;
      state.soundQueue.push({ type: 'arrow_recall', intensity: 0.85 });
    }
  }

  if (a.state === 'flying') {
    const nextX = a.x + a.vx * dt;
    const nextY = a.y + a.vy * dt;
    a.trail.push({ x: a.x, y: a.y, alpha: 0.85 });

    // Check active summoned stone pillar cover blocking arrow
    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      if (h.phase === 'active' && h.blocksArrow) {
        const hitP = segmentCircleIntersect(a.prevX, a.prevY, nextX, nextY, h.x, h.y, h.radius - 4);
        if (hitP.hit) {
          a.x = hitP.x;
          a.y = hitP.y;
          a.vx = 0;
          a.vy = 0;
          a.state = 'stuck';
          a.stuckTimer = 0;
          state.soundQueue.push({ type: 'arrow_stick', intensity: 0.8 });
          spawnParticles(state, hitP.x, hitP.y, 8, '#c7b89c', 25, 70, 0.35, 2, false);
          return;
        }
      }
    }

    // Check practice resonance bells & Boss Rush Temple runic practice target
    for (let i = 0; i < world.props.length; i++) {
      const prop = world.props[i];
      if (prop.kind !== 'resonance_bell' && prop.kind !== 'training_dummy') continue;
      const hitTarget = segmentCircleIntersect(a.prevX, a.prevY, nextX, nextY, prop.x, prop.y - 6, prop.radius + 5);
      if (hitTarget.hit) {
        a.x = hitTarget.x;
        a.y = hitTarget.y;
        a.vx = 0;
        a.vy = 0;
        a.state = 'stuck';
        a.stuckTimer = 0;
        a.embeddedIn = prop.id;
        if (prop.kind === 'training_dummy') {
          state.trainingDummyHitTimer = 0.36;
          state.trainingDummyHits += 1;
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.22);
          state.soundQueue.push({ type: 'boss_hit', intensity: 0.52 });
          spawnHitRing(state, prop.x, prop.y - 10, 32, '#ffe599', 0.38, 1.8);
          spawnParticles(state, prop.x, prop.y - 10, 18, '#fff1b8', 28, 110, 0.45, 2, true);
        } else {
          state.bellPulses[prop.id] = 1;
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.14);
          state.soundQueue.push({ type: 'bell_ring', intensity: 0.85 });
          spawnHitRing(state, prop.x, prop.y - 8, 28, '#ffe599', 0.42, 1.6);
          spawnParticles(state, prop.x, prop.y - 8, 14, '#fff1b8', 22, 85, 0.48, 2, true);
        }
        return;
      }
    }

    // Check Tutorial Awakening Sentinel hit (flying arrow)
    if (state.tutorial.active && state.tutorial.sentinel.alive) {
      const s = state.tutorial.sentinel;
      const hitS = segmentCircleIntersect(a.prevX, a.prevY, nextX, nextY, s.x, s.y - 4, s.radius + 5);
      if (hitS.hit) {
        a.x = hitS.x;
        a.y = hitS.y;
        a.vx = 0;
        a.vy = 0;
        a.state = 'stuck';
        a.stuckTimer = 0;
        a.embeddedIn = 'tutorial_sentinel';
        handleTutorialSentinelImpact(state, hitS.x, hitS.y, false);
        return;
      }
    }

    if (state.activeBossId) {
      const boss = state.bosses[state.activeBossId];
      if (boss.active && !boss.dying && !boss.defeated && boss.introTimer <= 0) {
        const weak = getBossWeakPointWorld(boss);
        const triggerArmorDeflect = (hx: number, hy: number) => {
          const normal = normalize(hx - boss.x, hy - boss.y);
          const nx = normal.x === 0 && normal.y === 0 ? -Math.cos(a.angle) : normal.x;
          const ny = normal.x === 0 && normal.y === 0 ? -Math.sin(a.angle) : normal.y;
          a.x = hx + nx * 5;
          a.y = hy + ny * 5;
          a.vx = nx * 115;
          a.vy = ny * 115;
          a.state = 'stuck';
          a.stuckTimer = 0;
          a.angle = Math.atan2(-ny, -nx);
          boss.armorDeflectFlash = 0.14;
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.08);
          state.soundQueue.push({ type: 'arrow_deflect', intensity: 0.9 });
          // Distinct muted metallic/stone sparks (no golden flash, no hitstop)
          spawnParticles(state, hx, hy, 8, '#9aa8b8', 35, 95, 0.28, 2, false);
          spawnParticles(state, hx, hy, 4, '#d0dae5', 45, 110, 0.22, 1, false);
          spawnHitRing(state, hx, hy, 14, '#8d9cad', 0.18, 1.1);
        };

        if (boss.weakExposed && !boss.shieldActive) {
          const weakHit = segmentCircleIntersect(
            a.prevX,
            a.prevY,
            nextX,
            nextY,
            weak.x,
            weak.y,
            weak.radius + 5
          );
          if (weakHit.hit) {
            if (isArrowHitValidForWeakPoint(boss, a.prevX, a.prevY, weakHit.x, weakHit.y)) {
              triggerBossHit(state, boss, weakHit.x, weakHit.y);
              spawnHitRing(state, weakHit.x, weakHit.y, 42, '#fff2bd', 0.44, 2.3);
              spawnHitRing(state, weakHit.x, weakHit.y, 26, weak.spec.impactColor, 0.34, 1.7);
              a.x = weakHit.x;
              a.y = weakHit.y;
              a.state = 'stuck';
              a.stuckTimer = 0;
              a.vx = 0;
              a.vy = 0;
              return;
            }
            // Arrow struck a directional boss's weak point from its closed/armored side
            triggerArmorDeflect(weakHit.x, weakHit.y);
            return;
          }
        }
        const bodyHit = segmentCircleIntersect(
          a.prevX,
          a.prevY,
          nextX,
          nextY,
          boss.x,
          boss.y,
          boss.radius - 2
        );
        if (
          bodyHit.hit &&
          boss.submerged < 0.65 &&
          !isArrowEnRouteToOpenWeakPoint(boss, a.prevX, a.prevY, a.vx, a.vy, 5)
        ) {
          triggerArmorDeflect(bodyHit.x, bodyHit.y);
          return;
        }
      }
    }

    const steps = 4;
    for (let s = 1; s <= steps; s++) {
      const sx = a.prevX + ((nextX - a.prevX) * s) / steps;
      const sy = a.prevY + ((nextY - a.prevY) * s) / steps;
      if (isWorldPointBlocked(world, sx, sy, 2, true)) {
        a.x = a.prevX + ((nextX - a.prevX) * (s - 1)) / steps;
        a.y = a.prevY + ((nextY - a.prevY) * (s - 1)) / steps;
        a.vx = 0;
        a.vy = 0;
        a.state = 'stuck';
        a.stuckTimer = 0;
        state.soundQueue.push({ type: 'arrow_stick', intensity: 0.85 });
        spawnParticles(state, sx, sy, 8, '#c7b89c', 25, 70, 0.35, 2, false);
        return;
      }
    }

    a.vx *= Math.pow(0.86, dt * 6);
    a.vy *= Math.pow(0.86, dt * 6);
    a.x = nextX;
    a.y = nextY;
    if (Math.hypot(a.vx, a.vy) < 45) {
      a.vx = 0;
      a.vy = 0;
      a.state = 'stuck';
      a.stuckTimer = 0;
      state.soundQueue.push({ type: 'arrow_stick', intensity: 0.6 });
    }
    return;
  }

  if (a.state === 'stuck') {
    a.stuckTimer += dt;
    if (Math.abs(a.vx) > 2 || Math.abs(a.vy) > 2) {
      const nx = a.x + a.vx * dt;
      const ny = a.y + a.vy * dt;
      if (!isWorldPointBlocked(world, nx, ny, 2, true)) {
        a.x = nx;
        a.y = ny;
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
    }
    if (a.stuckTimer > 0.14 && dist(p.x, p.y, a.x, a.y) < 15) {
      a.state = 'held';
      a.trail = [];
      state.soundQueue.push({ type: 'arrow_catch', intensity: 0.8 });
      spawnParticles(state, p.x, p.y - 4, 6, '#ffe5a3', 20, 55, 0.25, 1, true);
    }
    return;
  }

  if (a.state === 'returning') {
    if (!input.recallHeld) {
      a.state = 'stuck';
      a.stuckTimer = 0;
      a.vx = 0;
      a.vy = 0;
      return;
    }
    a.recallTime += dt;
    const dir = normalize(p.x - a.x, p.y - 2 - a.y);
    const speed = ARROW_RECALL_SPEED * clamp(0.65 + a.recallTime * 1.6, 0.65, 1.3);
    const nextX = a.x + dir.x * speed * dt;
    const nextY = a.y + dir.y * speed * dt;
    a.angle = Math.atan2(dir.y, dir.x);
    a.trail.push({ x: a.x, y: a.y, alpha: 0.9 });

    if (state.activeBossId && a.canHitOnReturn) {
      const boss = state.bosses[state.activeBossId];
      if (
        boss.active &&
        !boss.dying &&
        !boss.defeated &&
        boss.introTimer <= 0 &&
        boss.weakExposed &&
        !boss.shieldActive
      ) {
        const weak = getBossWeakPointWorld(boss);
        const weakHit = segmentCircleIntersect(a.x, a.y, nextX, nextY, weak.x, weak.y, weak.radius + 5);
        if (weakHit.hit) {
          a.canHitOnReturn = false;
          if (isArrowHitValidForWeakPoint(boss, a.x, a.y, weakHit.x, weakHit.y)) {
            triggerBossHit(state, boss, weakHit.x, weakHit.y, true);
            spawnHitRing(state, weakHit.x, weakHit.y, 54, '#ffe599', 0.52, 2.8);
            spawnHitRing(state, weakHit.x, weakHit.y, 34, '#ffffff', 0.4, 2.0);
            spawnHitRing(state, weakHit.x, weakHit.y, 24, weak.spec.impactColor, 0.34, 1.6);
          } else {
            boss.armorDeflectFlash = 0.14;
            state.soundQueue.push({ type: 'arrow_deflect', intensity: 0.85 });
            spawnParticles(state, weakHit.x, weakHit.y, 8, '#9aa8b8', 30, 85, 0.26, 2, false);
            spawnHitRing(state, weakHit.x, weakHit.y, 14, '#8d9cad', 0.18, 1.1);
          }
        }
      }
    }

    // Recall arrow chimes resonance bells & strikes the Temple practice target when pulled through
    for (let i = 0; i < world.props.length; i++) {
      const prop = world.props[i];
      if (prop.kind !== 'resonance_bell' && prop.kind !== 'training_dummy') continue;
      if (a.recallChimedBells?.includes(prop.id)) continue;
      const hitTarget = segmentCircleIntersect(a.x, a.y, nextX, nextY, prop.x, prop.y - 6, prop.radius + 7);
      if (hitTarget.hit) {
        if (!a.recallChimedBells) a.recallChimedBells = [];
        a.recallChimedBells.push(prop.id);
        if (prop.kind === 'training_dummy') {
          state.trainingDummyHitTimer = 0.42;
          state.trainingDummyHits += 1;
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.28);
          state.soundQueue.push({ type: 'boss_recall_hit', intensity: 0.65 });
          spawnHitRing(state, prop.x, prop.y - 10, 40, '#fff4cc', 0.48, 2.1);
          spawnParticles(state, prop.x, prop.y - 10, 22, '#ffe599', 36, 130, 0.52, 2, true);
        } else {
          state.bellPulses[prop.id] = 1;
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.16);
          state.soundQueue.push({ type: 'bell_ring', intensity: 1.0 });
          spawnHitRing(state, prop.x, prop.y - 8, 34, '#fff4cc', 0.48, 1.8);
          spawnParticles(state, prop.x, prop.y - 8, 16, '#ffe599', 26, 95, 0.52, 2, true);
        }
      }
    }

    // Recall arrow also strikes the Tutorial Awakening Sentinel when pulled through
    if (
      state.tutorial.active &&
      state.tutorial.sentinel.alive &&
      a.canHitOnReturn &&
      (state.tutorial.step === 'combat' || state.tutorial.step === 'shoot')
    ) {
      const s = state.tutorial.sentinel;
      const hitS = segmentCircleIntersect(a.x, a.y, nextX, nextY, s.x, s.y - 4, s.radius + 7);
      if (hitS.hit) {
        a.canHitOnReturn = false;
        handleTutorialSentinelImpact(state, hitS.x, hitS.y, true);
      }
    }

    a.x = nextX;
    a.y = nextY;

    if (dist(p.x, p.y - 2, a.x, a.y) < 15) {
      a.state = 'held';
      a.trail = [];
      state.soundQueue.push({ type: 'arrow_catch', intensity: 1 });
      spawnParticles(state, p.x, p.y - 4, 8, '#ffe5a3', 20, 65, 0.3, 2, true);
      spawnHitRing(state, p.x, p.y - 2, 14, '#ffe5a3', 0.2, 1.1);
      if (state.tutorial.active && recordTutorialRecallComplete(state.tutorial)) {
        state.soundQueue.push({ type: 'boss_roar', intensity: 0.78 });
        state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.35);
        spawnHitRing(state, state.tutorial.sentinel.x, state.tutorial.sentinel.y, 44, '#ffe599', 0.55, 2.2);
        spawnParticles(state, state.tutorial.sentinel.x, state.tutorial.sentinel.y - 6, 18, '#ffe599', 30, 110, 0.55, 2, true);
      }
    }
  }
}

function stepMemorials(state: GameState, dt: number): void {
  for (let i = 0; i < state.memorials.length; i++) {
    const m = state.memorials[i];
    if (m.emergeProgress < 1) {
      m.emergeProgress = Math.min(1, m.emergeProgress + dt * 0.42);
    }
  }
}

function stepWorldTriggers(state: GameState, world: WorldData, input: InputState, dt: number): void {
  const p = state.player;
  const biome: BiomeId = getBiomeAtWorld(world, p.x, p.y);
  if (biome !== state.currentBiome) {
    state.currentBiome = biome;
    if (!state.visitedBiomes[biome] || !state.activeBossId) {
      state.visitedBiomes[biome] = true;
      state.zoneBanner = { biomeId: biome, ...BIOME_LABELS[biome], timer: 3.1 };
    }
  }

  if (state.activeBossId) {
    state.approachIntensity = 1;
  } else {
    let maxTension = 0;
    for (const id of ALL_BOSS_IDS) {
      if (state.bosses[id].defeated) continue;
      const gate = ARENAS[id].gateRect;
      const gx = gate.x + gate.w / 2;
      const gy = gate.y + gate.h / 2;
      const d = dist(p.x, p.y, gx, gy);
      if (d < 240) {
        const t = clamp(1 - (d - 42) / 198, 0, 1);
        if (t > maxTension) maxTension = t;
      }
    }
    state.approachIntensity = damp(state.approachIntensity, maxTension, 4, dt);
  }

  for (let i = 0; i < world.props.length; i++) {
    const prop = world.props[i];
    if (prop.kind !== 'watcher') continue;
    const currentFade = state.watcherFades[prop.id];
    if (currentFade !== undefined) {
      if (currentFade > 0) {
        state.watcherFades[prop.id] = Math.max(0, currentFade - dt * 0.85);
      }
      continue;
    }
    if (dist(p.x, p.y, prop.x, prop.y) < 138) {
      state.watcherFades[prop.id] = 0.99;
      state.watcherEchoTimer = 3.2;
      state.soundQueue.push({ type: 'whisper_echo', intensity: 0.7 });
      spawnParticles(state, prop.x, prop.y - 10, 10, '#c8d6e0', 10, 32, 0.9, 1, true);
    }
  }

  // Check Ancient Throne interaction when all 12 guardians have fallen
  const allDefeated = state.defeatedBosses.length >= ALL_BOSS_IDS.length;
  const nearThrone = allDefeated && !state.activeBossId && dist(p.x, p.y, THRONE_POS.x, THRONE_POS.y + 10) < 48;
  state.interactThrone = nearThrone;

  if (nearThrone && input.interactJustPressed) {
    p.x = THRONE_POS.x;
    p.y = THRONE_POS.y + 2;
    p.vx = 0;
    p.vy = 0;
    p.animState = 'sitting';
    state.loreOverlay = null;
    state.memorialOverlay = null;
    state.zoneBanner = null;
    state.passageBanner = null;
    state.soundQueue.push({ type: 'throne_sit', intensity: 1 });
    state.screenState = 'ending';
    return;
  }

  let nearJournal = false;
  let nearBossRush = false;
  let nearBellProp: Prop | null = null;
  let closest: Prop | null = null;
  let bestDist = 34;
  for (let i = 0; i < world.props.length; i++) {
    const prop = world.props[i];
    if (prop.kind === 'memory_journal') {
      if (!state.activeBossId && dist(p.x, p.y, prop.x, prop.y) < 38) {
        nearJournal = true;
      }
      continue;
    }
    if (prop.kind === 'boss_rush_altar') {
      if (
        (state.endingCompleted || state.postGameUnlocked || state.bossRush.inTemple) &&
        !state.activeBossId &&
        dist(p.x, p.y, prop.x, prop.y) < 42
      ) {
        nearBossRush = true;
      }
      continue;
    }
    if (
      prop.kind === 'resonance_bell' &&
      prop.y < 140 * TILE_SIZE &&
      !state.activeBossId &&
      !state.tutorial.active &&
      !state.bossRush.inTemple
    ) {
      if (dist(p.x, p.y, prop.x, prop.y) < 40) {
        nearBellProp = prop;
      }
      continue;
    }
    if (!prop.loreText) continue;
    const d = dist(p.x, p.y, prop.x, prop.y);
    if (d < bestDist) {
      bestDist = d;
      closest = prop;
    }
  }
  state.interactJournal = nearJournal;
  state.interactBossRush = nearBossRush;
  state.interactBell = nearBellProp !== null;
  state.interactTarget = closest;

  let closestMemBoss: BossId | null = null;
  let bestMemDist = 42;
  for (let i = 0; i < state.memorials.length; i++) {
    const m = state.memorials[i];
    if (m.emergeProgress < 0.7) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d < bestMemDist) {
      bestMemDist = d;
      closestMemBoss = m.bossId;
    }
  }
  state.interactMemorialBossId = closestMemBoss;

  if (input.interactJustPressed && !state.activeBossId) {
    if (nearBellProp) {
      state.bellPulses[nearBellProp.id] = 1;
      state.soundQueue.push({ type: 'bell_ring', intensity: 1.0 });
      spawnHitRing(state, nearBellProp.x, nearBellProp.y - 8, 36, '#fff4cc', 0.45, 2.0);
      spawnParticles(state, nearBellProp.x, nearBellProp.y - 8, 18, '#ffe599', 26, 95, 0.52, 2, true);
      enterCombatTutorial(state, world, 'bell-replay');
      return;
    }
    if (nearBossRush) {
      state.bossRushModalOpen = true;
      state.loreOverlay = null;
      state.soundQueue.push({ type: 'seal_ignite', intensity: 0.9 });
      return;
    }
    if (nearJournal) {
      state.journalOverlayOpen = true;
      state.loreOverlay = null;
      state.soundQueue.push({ type: 'lore_chime', intensity: 0.85 });
      return;
    }
    if (closestMemBoss) {
      state.memorialOverlay = { bossId: closestMemBoss };
      state.loreOverlay = null;
      state.soundQueue.push({ type: 'memorial_chime', intensity: 0.9 });
      return;
    }
    if (closest && closest.loreText) {
      state.loreOverlay = {
        loreId: closest.loreId,
        title: closest.loreTitle ?? 'Echo',
        text: closest.loreText,
        timer: 6.2,
      };
      if (closest.loreId && !state.discoveredLoreIds.includes(closest.loreId)) {
        state.discoveredLoreIds.push(closest.loreId);
        if (state.discoveredLoreIds.length >= ALL_LORE_IDS.length) {
          unlockMasterySeal(state, 'lore_scholar');
        }
      }
      state.soundQueue.push({ type: 'lore_chime', intensity: 0.85 });
      spawnParticles(state, closest.x, closest.y - 8, 12, '#e6c373', 15, 45, 0.7, 2, true);
    }
  } else if (closest && input.interactJustPressed && closest.loreText) {
    state.loreOverlay = {
      loreId: closest.loreId,
      title: closest.loreTitle ?? 'Echo',
      text: closest.loreText,
      timer: 5.5,
    };
    if (closest.loreId && !state.discoveredLoreIds.includes(closest.loreId)) {
      state.discoveredLoreIds.push(closest.loreId);
      if (state.discoveredLoreIds.length >= ALL_LORE_IDS.length) {
        unlockMasterySeal(state, 'lore_scholar');
      }
    }
    state.soundQueue.push({ type: 'lore_chime', intensity: 0.85 });
    spawnParticles(state, closest.x, closest.y - 8, 10, '#e6c373', 15, 45, 0.65, 2, true);
  }

  if (!state.activeBossId && state.sealedHintCooldown <= 0 && !state.loreOverlay && !state.memorialOverlay) {
    const passageList = Object.values(world.passages);
    for (let i = 0; i < passageList.length; i++) {
      const passage = passageList[i];
      if (!isPassageBlocked(world, passage.id)) continue;
      const r = passage.rect;
      const closestX = Math.max(r.x, Math.min(p.x, r.x + r.w));
      const closestY = Math.max(r.y, Math.min(p.y, r.y + r.h));
      const d = Math.hypot(p.x - closestX, p.y - closestY);
      if (d <= PLAYER_RADIUS + 10) {
        state.sealedPassageHint = {
          passageId: passage.id,
          element: passage.element,
          timer: 2.6,
        };
        state.sealedHintCooldown = 3.2;
        break;
      }
    }
  }

  if (!state.activeBossId) {
    for (const id of ALL_BOSS_IDS) {
      const boss = state.bosses[id];
      if (boss.defeated || boss.active) continue;
      if (pointInRect(p.x, p.y, ARENAS[id].entryTrigger)) {
        boss.active = true;
        boss.introTimer = boss.introDuration;
        boss.state = 'intro';
        state.activeBossId = id;
        state.bossFightShotsFired = 0;
        state.bossFightShotsHit = 0;
        world.sealedBossId = id;
        world.sealedGateProgress = 0.08;
        // Immediately resolve player position against the newly sealed barriers
        // so the player can never be trapped inside a closing door frame.
        const nudged = resolveCircleWorldCollision(world, p.x, p.y, PLAYER_RADIUS);
        p.x = nudged.x;
        p.y = nudged.y;
        state.lastCheckpoint = { ...ARENAS[id].spawnPos };
        state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.55);
        state.soundQueue.push({ type: 'gate_close', intensity: 0.9 });
        state.soundQueue.push({ type: 'boss_roar', intensity: 1 });
        break;
      }
    }
  }
}

function stepHazards(state: GameState, dt: number): void {
  const p = state.player;
  const vulnerable = p.alive && p.invulnTimer <= 0;

  for (let i = state.hazards.length - 1; i >= 0; i--) {
    const h = state.hazards[i];
    if (h.phase === 'telegraph') {
      h.telegraphTimer -= dt;
      if (h.telegraphTimer <= 0) {
        h.phase = 'active';
        h.activeTimer = 0;
        if (
          h.kind === 'geyser' ||
          h.kind === 'ember_fissure' ||
          h.kind === 'cinder_ring' ||
          h.kind === 'lava_pool' ||
          h.kind === 'delayed_bomb'
        ) {
          state.shakeTrauma = Math.min(1, state.shakeTrauma + (h.kind === 'delayed_bomb' ? 0.34 : 0.22));
          state.soundQueue.push({
            type: h.kind === 'geyser' ? 'water_eruption' : 'fire_whoosh',
            intensity: h.kind === 'delayed_bomb' ? 0.88 : 0.72,
          });
          spawnParticles(
            state,
            h.x,
            h.y,
            h.kind === 'delayed_bomb' ? 20 : 12,
            h.color,
            25,
            h.kind === 'delayed_bomb' ? 125 : 95,
            0.5,
            2,
            true
          );
          spawnHitRing(state, h.x, h.y, h.maxRadius, h.color, 0.34, h.kind === 'delayed_bomb' ? 1.8 : 1.4);
        } else if (h.kind === 'flood_surge') {
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.36);
          state.soundQueue.push({ type: 'water_eruption', intensity: 0.95 });
          const safeX = h.targetX ?? h.x;
          const safeY = h.targetY ?? h.y;
          spawnHitRing(state, safeX, safeY, (h.innerRadius || 44) + 12, '#7ce8ff', 0.45, 1.8);
          spawnParticles(state, safeX, safeY, 16, '#6bc5e8', 35, 110, 0.55, 2, true);
        } else if (
          h.kind === 'tentacle' ||
          h.kind === 'stone_pillar' ||
          h.kind === 'root_spike' ||
          h.kind === 'thorn_bloom' ||
          h.kind === 'water_clone'
        ) {
          state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.25);
          state.soundQueue.push({ type: 'boss_slam', intensity: 0.65 });
          spawnHitRing(state, h.x, h.y, h.maxRadius, h.color, 0.28, 1.4);
        }
      }
      continue;
    }

    h.activeTimer += dt;
    const progress = clamp(h.activeTimer / Math.max(h.activeDuration, 0.01), 0, 1);

    if (
      h.kind === 'rock' ||
      h.kind === 'spirit_orb' ||
      h.kind === 'fire_wave' ||
      h.kind === 'crystal_shard' ||
      h.kind === 'tidal_wall'
    ) {
      if (h.curveRate) {
        const rot = h.curveRate * dt;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const nvx = h.vx * c - h.vy * s;
        const nvy = h.vx * s + h.vy * c;
        h.vx = nvx;
        h.vy = nvy;
        h.angle = Math.atan2(nvy, nvx);
      }
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (vulnerable && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, h.radius)) {
        killPlayer(state);
      }
      if (Math.random() < dt * 16) {
        spawnParticles(state, h.x, h.y, 1, h.secondaryColor ?? h.color, 5, 20, 0.25, 1, true);
      }
    } else if (h.kind === 'tide_ring') {
      const r = h.radius + (h.maxRadius - h.radius) * progress;
      h.innerRadius = Math.max(0, r - 9);
      if (vulnerable && circleIntersectsRing(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, r, h.innerRadius)) {
        killPlayer(state);
      }
    } else if (
      h.kind === 'shockwave' ||
      h.kind === 'geyser' ||
      h.kind === 'ember_fissure' ||
      h.kind === 'root_spike' ||
      h.kind === 'thorn_bloom' ||
      h.kind === 'cinder_ring' ||
      h.kind === 'water_clone'
    ) {
      if (vulnerable && progress < 0.72 && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, h.maxRadius - 4)) {
        killPlayer(state);
      }
    } else if (h.kind === 'delayed_bomb') {
      if (vulnerable && progress < 0.58 && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, h.maxRadius - 4)) {
        killPlayer(state);
      }
    } else if (h.kind === 'flood_surge') {
      // Arena-wide rising flood that spares the glowing safe-zone island circle at (targetX, targetY)
      const safeX = h.targetX ?? h.x;
      const safeY = h.targetY ?? h.y;
      const safeR = Math.max(28, h.innerRadius || 44);
      if (
        vulnerable &&
        progress > 0.08 &&
        progress < 0.82 &&
        dist(p.x, p.y, h.x, h.y) < h.maxRadius &&
        dist(p.x, p.y, safeX, safeY) > safeR
      ) {
        killPlayer(state);
      }
    } else if (h.kind === 'stone_pillar') {
      // Initial eruption deals damage; afterwards pillar lingers as stone cover
      if (vulnerable && progress < 0.16 && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, h.maxRadius - 4)) {
        killPlayer(state);
      }
    } else if (h.kind === 'poison_pool' || h.kind === 'lava_pool') {
      if (vulnerable && progress < 0.9 && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 2, h.x, h.y, h.maxRadius - 5)) {
        killPlayer(state);
      }
    } else if (h.kind === 'sword_arc' || h.kind === 'heat_beam') {
      if (h.kind === 'heat_beam' && h.sweepRate) {
        h.angle += h.sweepRate * dt;
      }
      const hitDist = dist(p.x, p.y, h.x, h.y);
      if (
        vulnerable &&
        progress < 0.8 &&
        hitDist + (PLAYER_RADIUS - 1) >= h.innerRadius &&
        circleInCone(p.x, p.y, PLAYER_RADIUS - 1, h.x, h.y, h.radius, h.angle, h.arcSpread)
      ) {
        killPlayer(state);
      }
    } else if (h.kind === 'tentacle') {
      const len = h.maxRadius * Math.sin(progress * Math.PI);
      const tx = h.x - Math.cos(h.angle) * len * 0.65;
      const ty = h.y - Math.sin(h.angle) * len * 0.65;
      if (vulnerable && progress < 0.82 && circlesOverlap(p.x, p.y, PLAYER_RADIUS - 1, tx, ty, h.radius)) {
        killPlayer(state);
      }
    }

    if (h.activeTimer >= h.activeDuration) {
      state.hazards.splice(i, 1);
    }
  }
}

function stepParticles(state: GameState, dt: number): void {
  for (let i = 0; i < state.particles.length; i++) {
    const p = state.particles[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vz -= p.gravity * dt;
    p.z = Math.max(0, p.z + p.vz * dt);
    if (p.z <= 0 && p.vz < 0) {
      p.vz = -p.vz * 0.3;
      p.vx *= 0.6;
      p.vy *= 0.6;
    }
    p.alpha = 1 - p.life / p.maxLife;
  }
}

function stepAmbientMotes(state: GameState, dt: number): void {
  for (let i = 0; i < state.ambientMotes.length; i++) {
    const m = state.ambientMotes[i];
    m.x += (m.vx + Math.sin(state.time * 0.8 + m.phase) * 6) * dt;
    m.y += m.vy * dt;
  }
}

export function buildHudSnapshot(
  state: GameState,
  mutedOrMixer: boolean | AudioMixerSettings,
  musicMuted = false,
  hasSaveData = false,
  gamepadActive = false,
  postGameUnlocked = false
): HudSnapshot {
  const mixer: AudioMixerSettings =
    typeof mutedOrMixer === 'boolean'
      ? {
          masterMuted: mutedOrMixer,
          musicMuted,
          ambienceMuted: false,
          musicVolume: 0.8,
          sfxVolume: 0.9,
          ambienceVolume: 0.65,
        }
      : mutedOrMixer;
  const activeBoss = state.activeBossId ? state.bosses[state.activeBossId] : null;
  const interactTargetKind: 'lore' | 'memorial' | 'throne' | 'journal' | 'boss_rush' | 'bell' | null =
    state.screenState !== 'playing' || state.tutorial.active
      ? null
      : state.interactThrone
        ? 'throne'
        : state.interactBell
          ? 'bell'
          : state.interactBossRush
            ? 'boss_rush'
            : state.interactJournal
              ? 'journal'
              : state.interactMemorialBossId
                ? 'memorial'
                : state.interactTarget
                  ? 'lore'
                  : null;
  return {
    screenState: state.screenState,
    arrowState: state.arrow.state,
    playerAlive: state.player.alive,
    currentBiome: state.currentBiome,
    activeBoss:
      activeBoss && !activeBoss.defeated
        ? {
            id: activeBoss.id,
            element: activeBoss.element,
            tier: activeBoss.tier,
            name: activeBoss.name,
            epithet: activeBoss.epithet,
            sealsRemaining: activeBoss.sealsRemaining,
            maxSeals: activeBoss.maxSeals,
            phase: activeBoss.phase,
            weakExposed: activeBoss.weakExposed,
            introActive: activeBoss.introTimer > 0,
            dying: activeBoss.dying,
          }
        : null,
    defeatedBosses: [...state.defeatedBosses],
    unlockedPassages: [...state.unlockedPassages],
    elementalProgress: computeElementalProgress(state.defeatedBosses),
    allGuardiansDefeated: state.defeatedBosses.length >= ALL_BOSS_IDS.length,
    endingCompleted: state.endingCompleted,
    deaths: state.deaths,
    elapsedSeconds: state.elapsedRunTime,
    bestTimeSeconds: state.bestTimeSeconds,
    zoneBanner: state.zoneBanner
      ? {
          biomeId: state.zoneBanner.biomeId,
          name: state.zoneBanner.name,
          subtitle: state.zoneBanner.subtitle,
          alpha: Math.max(0, Math.min(1, state.zoneBanner.timer * 1.4, (3.1 - state.zoneBanner.timer) * 2.5)),
        }
      : null,
    passageBanner: state.passageBanner
      ? {
          passageId: state.passageBanner.passageId,
          element: state.passageBanner.element,
          alpha: Math.max(0, Math.min(1, state.passageBanner.timer * 1.2, (4.4 - state.passageBanner.timer) * 2.0)),
        }
      : null,
    sealedPassageHint: state.sealedPassageHint
      ? {
          passageId: state.sealedPassageHint.passageId,
          element: state.sealedPassageHint.element,
          alpha: Math.max(0, Math.min(1, state.sealedPassageHint.timer * 1.5, (2.6 - state.sealedPassageHint.timer) * 3.0)),
        }
      : null,
    interactPrompt:
      interactTargetKind === 'throne'
        ? '[E] Sit.'
        : interactTargetKind === 'bell'
          ? '[E] Ring Bell'
          : interactTargetKind === 'boss_rush'
            ? '[E] Boss Rush'
            : interactTargetKind === 'journal'
              ? '[E] Journal'
              : interactTargetKind === 'memorial'
                ? '[E] Remember'
                : interactTargetKind === 'lore'
                  ? '[E] Read'
                  : null,
    interactTargetKind,
    loreOverlay: state.loreOverlay ? { ...state.loreOverlay } : null,
    memorialOverlay: state.memorialOverlay ? { ...state.memorialOverlay } : null,
    journalOverlayOpen: state.journalOverlayOpen,
    bossRushModalOpen: state.bossRushModalOpen,
    bossRush: {
      active: state.bossRush.active,
      bossIndex: state.bossRush.bossIndex,
      totalBosses: state.bossRush.order.length,
      elapsedSeconds: state.bossRush.elapsedSeconds,
      stageElapsedSeconds: state.bossRush.stageElapsedSeconds,
      bossSplitsMs: { ...state.bossRush.bossSplitsMs },
      deaths: state.bossRush.deaths,
      completed: state.bossRush.completed,
      bestTimeSeconds: state.bossRush.bestTimeSeconds,
      newRecord: state.bossRush.newRecord,
      launchedFromMenu: state.bossRush.launchedFromMenu,
      inTemple: state.bossRush.inTemple,
      bestSplitsMs: { ...state.bossRush.bestSplitsMs },
      lastSplitDelta: state.bossRush.lastSplitDelta
        ? {
            bossId: state.bossRush.lastSplitDelta.bossId,
            splitMs: state.bossRush.lastSplitDelta.splitMs,
            deltaMs: state.bossRush.lastSplitDelta.deltaMs,
            isBest: state.bossRush.lastSplitDelta.isBest,
            alpha: Math.max(
              0,
              Math.min(1, state.bossRush.lastSplitDelta.timer * 1.6, (2.8 - state.bossRush.lastSplitDelta.timer) * 4.0)
            ),
          }
        : null,
      order: [...state.bossRush.order],
    },
    discoveredLoreIds: [...state.discoveredLoreIds],
    muted: mixer.masterMuted,
    musicMuted: mixer.musicMuted,
    ambienceMuted: mixer.ambienceMuted,
    musicVolume: mixer.musicVolume,
    sfxVolume: mixer.sfxVolume,
    ambienceVolume: mixer.ambienceVolume,
    bossBannerVictory: state.bossBannerVictory
      ? {
          bossId: state.bossBannerVictory.bossId,
          name: state.bossBannerVictory.name,
          alpha: Math.min(1, state.bossBannerVictory.timer, (3.4 - state.bossBannerVictory.timer) * 2.5),
        }
      : null,
    lastDefeatBossId: state.lastDefeatBossId,
    lastDefeatBossName: state.lastDefeatBossName,
    lastDefeatSealsLeft: state.lastDefeatSealsLeft,
    approachIntensity: state.approachIntensity,
    discoveredLoreCount: state.discoveredLoreIds.length,
    totalLoreCount: ALL_LORE_IDS.length,
    watcherEchoTimer: state.watcherEchoTimer,
    worldDrainProgress: state.worldDrainProgress,
    hasSaveData,
    postGameUnlocked: postGameUnlocked || state.postGameUnlocked || state.endingCompleted,
    unlockedAchievements: [...state.unlockedAchievements],
    achievementToast: state.achievementToast
      ? {
          id: state.achievementToast.id,
          alpha: Math.max(
            0,
            Math.min(1, state.achievementToast.timer * 1.4, (3.6 - state.achievementToast.timer) * 3.5)
          ),
        }
      : null,
    gamepadActive,
    isRematchActive: state.rematchBossId !== null,
    tutorial: buildTutorialHudSummary(state.tutorial),
  };
}

function handleTutorialSentinelImpact(
  state: GameState,
  hitX: number,
  hitY: number,
  viaRecall: boolean
): void {
  const outcome = recordTutorialSentinelHit(state.tutorial);
  const s = state.tutorial.sentinel;

  if (outcome === 'advance_recall') {
    state.hitstopTimer = 0.045;
    state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.28);
    state.soundQueue.push({ type: 'boss_hit', intensity: 0.72 });
    spawnHitRing(state, hitX, hitY, 38, '#ffe599', 0.42, 2.0);
    spawnParticles(state, hitX, hitY, 18, '#fff1b8', 30, 115, 0.48, 2, true);
    return;
  }

  if (outcome === 'combat_damage') {
    state.hitstopTimer = 0.06;
    state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.44);
    state.flashAlpha = 0.22;
    state.flashColor = '#fff0b8';
    state.soundQueue.push({ type: viaRecall ? 'boss_recall_hit' : 'boss_hit', intensity: 0.9 });
    spawnHitRing(state, hitX, hitY, 46, '#ffe599', 0.48, 2.4);
    spawnParticles(state, hitX, hitY, 24, '#ffe599', 35, 130, 0.55, 2, true);
    return;
  }

  if (outcome === 'combat_defeat') {
    state.hazards = [];
    state.hitstopTimer = 0.09;
    state.shakeTrauma = 0.82;
    state.flashAlpha = 0.48;
    state.flashColor = '#fff5d0';
    state.soundQueue.push({ type: 'boss_die', intensity: 0.92 });
    state.soundQueue.push({ type: 'seal_ignite', intensity: 1.0 });
    spawnHitRing(state, s.x, s.y - 4, 72, '#ffe599', 0.68, 2.8);
    spawnHitRing(state, s.x, s.y - 4, 44, '#ffffff', 0.5, 2.0);
    spawnParticles(state, s.x, s.y - 4, 42, '#ffe599', 45, 165, 0.85, 2, true);
    spawnParticles(state, s.x, s.y - 4, 22, '#e68c5c', 30, 120, 0.7, 2, true);
    return;
  }

  // Hit before shoot/combat stage — gentle spark resonance so arrow feels tactile
  state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.14);
  state.soundQueue.push({ type: 'bell_ring', intensity: 0.65 });
  spawnHitRing(state, hitX, hitY, 24, '#e6c373', 0.32, 1.4);
  spawnParticles(state, hitX, hitY, 10, '#ffe599', 20, 75, 0.35, 2, true);
}

function stepCombatTutorial(state: GameState, world: WorldData, dt: number): void {
  const tut = state.tutorial;
  const s = tut.sentinel;
  const p = state.player;

  tut.hitFeedbackTimer = Math.max(0, tut.hitFeedbackTimer - dt);
  tut.stepBannerTimer = Math.max(0, tut.stepBannerTimer - dt);
  s.hitFlashTimer = Math.max(0, s.hitFlashTimer - dt);
  s.pulseTimer += dt;
  s.facingAngle = Math.atan2(p.y - s.y, p.x - s.x);

  // Stage 2 (dodge): periodically emit a slow golden training shockwave ring to practice rolling
  if (tut.step === 'dodge') {
    tut.dodgePromptTimer -= dt;
    if (tut.dodgePromptTimer <= 0) {
      tut.dodgePromptTimer = 2.4;
      state.soundQueue.push({ type: 'bell_ring', intensity: 0.7 });
      state.hazards.push({
        id: state.nextHazardId++,
        kind: 'tide_ring',
        x: s.x,
        y: s.y,
        vx: 0,
        vy: 0,
        radius: 20,
        maxRadius: 155,
        innerRadius: 12,
        angle: 0,
        arcSpread: 0,
        telegraphTimer: 0.45,
        telegraphDuration: 0.45,
        activeTimer: 0,
        activeDuration: 1.55,
        phase: 'telegraph',
        color: '#e6c373',
        secondaryColor: '#fff1b8',
        seed: Math.random(),
      });
    }
    return;
  }

  // Stage 5 (combat): lively 2-attack Sentinel Construct pattern
  if (tut.step === 'combat' && s.alive) {
    // Gentle floating patrol around northern rune circle
    const targetX = s.homeX + Math.sin(s.pulseTimer * 1.1) * 34;
    const targetY = s.homeY + Math.cos(s.pulseTimer * 0.85) * 12;
    s.x = damp(s.x, targetX, 3.2, dt);
    s.y = damp(s.y, targetY, 3.2, dt);

    // Contact protection
    if (p.invulnTimer <= 0 && circlesOverlap(p.x, p.y, PLAYER_RADIUS, s.x, s.y, s.radius - 2)) {
      killPlayer(state);
    }

    s.stateTimer -= dt;
    if (s.stateTimer <= 0) {
      if (s.attackIndex % 2 === 0) {
        // Attack A: 3-orb golden-amber volley
        const baseAngle = Math.atan2(p.y - s.y, p.x - s.x);
        const spreads = [-0.34, 0, 0.34];
        state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.72 });
        spawnHitRing(state, s.x, s.y - 4, 30, '#ffb45c', 0.35, 1.5);
        for (const offset of spreads) {
          const ang = baseAngle + offset;
          state.hazards.push({
            id: state.nextHazardId++,
            kind: 'spirit_orb',
            x: s.x + Math.cos(ang) * 16,
            y: s.y + Math.sin(ang) * 16,
            vx: Math.cos(ang) * 96,
            vy: Math.sin(ang) * 96,
            radius: 6,
            maxRadius: 6,
            innerRadius: 0,
            angle: ang,
            arcSpread: 0,
            telegraphTimer: 0.42,
            telegraphDuration: 0.42,
            activeTimer: 0,
            activeDuration: 2.3,
            phase: 'telegraph',
            color: '#f2a84b',
            secondaryColor: '#fff1b8',
            seed: Math.random(),
          });
        }
        s.state = 'telegraph_orb';
        s.stateTimer = 2.35;
      } else {
        // Attack B: Telegraphed ground shockwave beneath player's feet
        state.hazards.push({
          id: state.nextHazardId++,
          kind: 'cinder_ring',
          x: p.x,
          y: p.y,
          vx: 0,
          vy: 0,
          radius: 12,
          maxRadius: 34,
          innerRadius: 0,
          angle: 0,
          arcSpread: 0,
          telegraphTimer: 0.98,
          telegraphDuration: 0.98,
          activeTimer: 0,
          activeDuration: 0.48,
          phase: 'telegraph',
          color: '#e68c5c',
          secondaryColor: '#ffe599',
          seed: Math.random(),
        });
        s.state = 'telegraph_slam';
        s.stateTimer = 2.45;
      }
      s.attackIndex += 1;
    }
    return;
  }

  // Stage 6 (complete): brief victory celebration then enter Your Tomb!
  if (tut.step === 'complete') {
    tut.completeTimer -= dt;
    if (tut.completeTimer <= 0) {
      exitCombatTutorial(state, world, true);
    }
  }
}
