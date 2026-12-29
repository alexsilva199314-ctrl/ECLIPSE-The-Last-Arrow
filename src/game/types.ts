import type { TutorialHudSummary, TutorialState } from './tutorial/CombatTutorial';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'victory' | 'gameover' | 'ending';

export type ElementId = 'earth' | 'nature' | 'water' | 'fire';

export type BiomeId = 'sanctuary' | 'temple' | 'forest' | 'cavern' | 'ashen' | 'throne';

export type BossId =
  // Earth Path (North)
  | 'guardian'
  | 'matriarch'
  | 'worldroot'
  // Nature Path (West)
  | 'stag'
  | 'choir'
  | 'saint'
  // Water Path (East)
  | 'king'
  | 'leviathan'
  | 'tide'
  // Fire Path (South)
  | 'colossus'
  | 'oracle'
  | 'furnace';

export type BossTier = 1 | 2 | 3;

export type PassageId =
  | 'earth_1_2'
  | 'earth_2_3'
  | 'nature_1_2'
  | 'nature_2_3'
  | 'water_1_2'
  | 'water_2_3'
  | 'fire_1_2'
  | 'fire_2_3'
  | 'throne_gate';

export type ArrowState = 'held' | 'charging' | 'flying' | 'stuck' | 'returning';

export type PlayerAnimState = 'idle' | 'walk' | 'run' | 'roll' | 'aim' | 'shoot' | 'dead' | 'sitting';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Prop {
  id: string;
  kind:
    | 'pillar'
    | 'pillar_broken'
    | 'tree'
    | 'tree_ancient'
    | 'brazier'
    | 'crystal'
    | 'statue'
    | 'arch'
    | 'ruin_wall'
    | 'shrine_altar'
    | 'lore_stone'
    | 'mushroom'
    | 'bones'
    | 'banner'
    | 'sword_stuck'
    | 'lantern'
    | 'lily_pad'
    | 'urn'
    | 'rubble'
    | 'fern'
    | 'log'
    | 'stalagmite'
    | 'fallen_armor'
    | 'wall_relief'
    | 'memorial_altar'
    | 'watcher'
    | 'element_monument'
    | 'ancient_throne'
    | 'foreground_arch'
    | 'foreground_canopy'
    | 'root_cluster'
    | 'waterfall_basin'
    | 'furnace_vent'
    | 'mineral_cluster'
    | 'sarcophagus'
    | 'origin_monument'
    | 'resonance_bell'
    | 'memory_journal'
    | 'boss_rush_altar'
    | 'training_dummy';
  x: number;
  y: number;
  radius: number; // collision radius (0 = non-solid)
  height: number; // visual height hint for sorting
  solid: boolean;
  blocksArrow: boolean;
  biome: BiomeId;
  variant: number;
  element?: ElementId;
  loreId?: string;
  loreText?: string;
  loreTitle?: string;
  bossRef?: BossId;
  destroyed?: boolean;
}

export interface PassageDef {
  id: PassageId;
  element: ElementId | 'eclipse';
  requiredBosses: BossId[];
  rect: Rect; // world rect that blocks movement & arrows while sealed
  orientation: 'horizontal' | 'vertical';
  biome: BiomeId;
}

export interface PassageUnlockAnim {
  id: PassageId;
  progress: number; // 0 -> 1 opening animation
  element: ElementId | 'eclipse';
  x: number;
  y: number;
}

export interface ArenaDef {
  id: BossId;
  element: ElementId;
  tier: BossTier;
  name: string;
  epithet: string;
  biome: BiomeId;
  bounds: Rect;
  center: Vec2;
  gateRect: Rect; // gate that seals during fight
  gateSide: 'south' | 'east' | 'west' | 'north';
  entryTrigger: Rect;
  spawnPos: Vec2; // safe retry respawn outside arena
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facingX: number;
  facingY: number;
  hp: number; // Strictly 1 HP
  alive: boolean;
  animState: PlayerAnimState;
  walkCycle: number;
  rollTimer: number;
  rollCooldown: number;
  rollDirX: number;
  rollDirY: number;
  rollBuffer: number;
  invulnTimer: number;
  shootAnimTimer: number;
  drawCharge: number; // 0..1
  deathTimer: number;
  squashX: number;
  squashY: number;
  stepDistAccum: number;
  scarfPoints: Vec2[];
  trailGhosts: Array<{ x: number; y: number; alpha: number; aimAngle: number }>;
}

export interface Arrow {
  state: ArrowState;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  stuckTimer: number;
  recallTime: number;
  chargePower: number;
  canHitOnReturn: boolean;
  trail: Array<{ x: number; y: number; alpha: number }>;
  embeddedIn?: string;
  recallChimedBells?: string[];
}

export type HazardKind =
  | 'shockwave'
  | 'rock'
  | 'spirit_orb'
  | 'antler_wave'
  | 'geyser'
  | 'tentacle'
  | 'tide_ring'
  | 'sword_arc'
  | 'ember_fissure'
  | 'fire_wave'
  | 'stone_pillar'
  | 'root_spike'
  | 'thorn_bloom'
  | 'poison_pool'
  | 'crystal_shard'
  | 'tidal_wall'
  | 'water_clone'
  | 'cinder_ring'
  | 'heat_beam'
  | 'lava_pool'
  | 'flood_surge'
  | 'delayed_bomb';

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  innerRadius: number;
  angle: number;
  arcSpread: number;
  telegraphTimer: number;
  telegraphDuration: number;
  activeTimer: number;
  activeDuration: number;
  phase: 'telegraph' | 'active' | 'fade';
  color: string;
  secondaryColor?: string;
  targetX?: number;
  targetY?: number;
  damageRadius?: number;
  blocksArrow?: boolean;
  /** Optional angular curve rate (rad/s) for flowing organic/water projectiles */
  curveRate?: number;
  /** Optional angular sweep speed (rad/s) for sweeping heat beams */
  sweepRate?: number;
  seed: number;
}

export interface BossLimb {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  state: 'idle' | 'raise' | 'slam' | 'recover';
  scale: number;
  flash: number;
}

export interface BossEntity {
  id: BossId;
  element: ElementId;
  tier: BossTier;
  name: string;
  epithet: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  facing: number;
  radius: number;
  weakOffset: Vec2;
  weakRadius: number;
  weakExposed: boolean;
  weakExposeAmount: number; // 0..1 smooth animation
  maxSeals: number; // Tier 1: 1 (Colossus 2), Tier 2: 2, Tier 3: 3
  sealsRemaining: number;
  phase: number; // 1, 2, or 3
  active: boolean;
  defeated: boolean;
  dying: boolean;
  deathTimer: number;
  introTimer: number;
  introDuration: number;
  state: string;
  stateTimer: number;
  attackIndex: number;
  cooldownTimer: number;
  hitFlash: number;
  armorDeflectFlash: number;
  submerged: number; // 0 = above, 1 = submerged
  shieldActive: boolean; // protective barrier / defensive form
  arenaTransformLevel: number; // 0..1 arena shift in Tier 3 battles
  clones?: Array<{ x: number; y: number; alpha: number; angle: number }>;
  leftArm: BossLimb;
  rightArm: BossLimb;
  targetX: number;
  targetY: number;
  chargeDirX: number;
  chargeDirY: number;
  squashX: number;
  squashY: number;
  animTime: number;
  comboStep?: number;
  telegraphLine?: { x1: number; y1: number; x2: number; y2: number; progress: number };
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  glow: boolean;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  phase: number;
}

export interface Decal {
  x: number;
  y: number;
  radius: number;
  kind: 'crack' | 'scorch' | 'splash' | 'blood_ash' | 'arrow_mark' | 'rupture' | 'vine_scar';
  alpha: number;
}

export interface HitRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Optional analog movement vector (-1..1) from PC gamepad left stick */
  moveX?: number;
  moveY?: number;
  /** Optional manual 360-degree aim angle (radians) from PC gamepad right stick */
  stickAimActive?: boolean;
  stickAimAngle?: number;
  rollHeld: boolean;
  rollJustPressed: boolean;
  shootHeld: boolean;
  shootJustPressed: boolean;
  shootJustReleased: boolean;
  recallHeld: boolean;
  interactJustPressed: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  hasMouseMoved: boolean;
}

export type SoundEventType =
  | 'step_stone'
  | 'step_forest'
  | 'step_water'
  | 'step_ash'
  | 'roll'
  | 'bow_draw'
  | 'bow_shoot'
  | 'arrow_stick'
  | 'arrow_deflect'
  | 'arrow_recall'
  | 'arrow_catch'
  | 'boss_roar'
  | 'boss_slam'
  | 'boss_charge'
  | 'boss_hit'
  | 'boss_die'
  | 'player_die'
  | 'lore_chime'
  | 'seal_ignite'
  | 'water_eruption'
  | 'fire_whoosh'
  | 'sword_swing'
  | 'victory_chord'
  | 'gate_close'
  | 'whisper_echo'
  | 'memorial_chime'
  | 'passage_unlock'
  | 'throne_sit'
  | 'bow_full_charge'
  | 'bell_ring'
  | 'boss_recall_hit';

export interface SoundEvent {
  type: SoundEventType;
  intensity?: number;
  biome?: BiomeId;
}

export interface LoreOverlay {
  loreId?: string;
  title: string;
  text: string;
  timer: number;
}

export interface ElementalPathProgress {
  element: ElementId;
  defeatedCount: number;
  totalCount: number;
  completed: boolean;
  bosses: BossId[];
}

export interface HudSnapshot {
  screenState: GameScreenState;
  arrowState: ArrowState;
  playerAlive: boolean;
  currentBiome: BiomeId;
  activeBoss: {
    id: BossId;
    element: ElementId;
    tier: BossTier;
    name: string;
    epithet: string;
    sealsRemaining: number;
    maxSeals: number;
    phase: number;
    weakExposed: boolean;
    introActive: boolean;
    dying: boolean;
  } | null;
  defeatedBosses: BossId[];
  unlockedPassages: PassageId[];
  elementalProgress: Record<ElementId, ElementalPathProgress>;
  allGuardiansDefeated: boolean;
  endingCompleted: boolean;
  deaths: number;
  elapsedSeconds: number;
  bestTimeSeconds: number | null;
  zoneBanner: { biomeId: BiomeId; name: string; subtitle: string; alpha: number } | null;
  passageBanner: { passageId: PassageId; element: ElementId | 'eclipse'; alpha: number } | null;
  sealedPassageHint: { passageId: PassageId; element: ElementId | 'eclipse'; alpha: number } | null;
  interactPrompt: string | null;
  interactTargetKind: 'lore' | 'memorial' | 'throne' | 'journal' | 'boss_rush' | 'bell' | null;
  loreOverlay: LoreOverlay | null;
  memorialOverlay: { bossId: BossId } | null;
  journalOverlayOpen: boolean;
  bossRushModalOpen: boolean;
  bossRush: {
    active: boolean;
    bossIndex: number;
    totalBosses: number;
    elapsedSeconds: number;
    stageElapsedSeconds: number;
    bossSplitsMs: Partial<Record<BossId, number>>;
    deaths: number;
    completed: boolean;
    bestTimeSeconds: number | null;
    newRecord: boolean;
    launchedFromMenu: boolean;
    inTemple: boolean;
    bestSplitsMs: Partial<Record<BossId, number>>;
    lastSplitDelta: {
      bossId: BossId;
      splitMs: number;
      deltaMs: number | null;
      isBest: boolean;
      alpha: number;
    } | null;
    order: BossId[];
  };
  discoveredLoreIds: string[];
  muted: boolean;
  musicMuted: boolean;
  ambienceMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  bossBannerVictory: { bossId: BossId; name: string; alpha: number } | null;
  lastDefeatBossId: BossId | null;
  lastDefeatBossName: string | null;
  lastDefeatSealsLeft: number;
  approachIntensity: number;
  discoveredLoreCount: number;
  totalLoreCount: number;
  watcherEchoTimer: number;
  worldDrainProgress: number;
  hasSaveData: boolean;
  postGameUnlocked: boolean;
  unlockedAchievements: string[];
  achievementToast: { id: string; alpha: number } | null;
  gamepadActive: boolean;
  isRematchActive: boolean;
  tutorial: TutorialHudSummary;
}

export interface GuidingLightState {
  active: boolean;
  x: number;
  y: number;
  alpha: number;
  phase: number;
  reappearTimer: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
}

export interface GameState {
  screenState: GameScreenState;
  time: number;
  elapsedRunTime: number;
  hitstopTimer: number;
  timeScale: number;
  shakeTrauma: number;
  flashAlpha: number;
  flashColor: string;
  fadeAlpha: number;
  cameraX: number;
  cameraY: number;
  player: Player;
  arrow: Arrow;
  bosses: Record<BossId, BossEntity>;
  activeBossId: BossId | null;
  hazards: Hazard[];
  nextHazardId: number;
  particles: Particle[];
  particleCursor: number;
  decals: Decal[];
  hitRings: HitRing[];
  ambientMotes: AmbientMote[];
  currentBiome: BiomeId;
  visitedBiomes: Record<BiomeId, boolean>;
  zoneBanner: { biomeId: BiomeId; name: string; subtitle: string; timer: number } | null;
  passageBanner: { passageId: PassageId; element: ElementId | 'eclipse'; timer: number } | null;
  sealedPassageHint: { passageId: PassageId; element: ElementId | 'eclipse'; timer: number } | null;
  sealedHintCooldown: number;
  bossBannerVictory: { bossId: BossId; name: string; timer: number } | null;
  loreOverlay: LoreOverlay | null;
  memorialOverlay: { bossId: BossId } | null;
  journalOverlayOpen: boolean;
  bossRushModalOpen: boolean;
  interactTarget: Prop | null;
  interactMemorialBossId: BossId | null;
  interactThrone: boolean;
  interactJournal: boolean;
  interactBossRush: boolean;
  interactBell: boolean;
  memorials: Array<{
    bossId: BossId;
    x: number;
    y: number;
    emergeProgress: number;
  }>;
  unlockedPassages: PassageId[];
  passageAnims: PassageUnlockAnim[];
  watcherFades: Record<string, number>;
  watcherEchoTimer: number;
  memorialMusicTimer: number;
  approachIntensity: number;
  discoveredLoreIds: string[];
  deaths: number;
  defeatedBosses: BossId[];
  endingCompleted: boolean;
  postGameUnlocked: boolean;
  lastCheckpoint: Vec2;
  lastDefeatBossId: BossId | null;
  lastDefeatBossName: string | null;
  lastDefeatSealsLeft: number;
  soundQueue: SoundEvent[];
  eclipsePulse: number;
  victoryDelayTimer: number;
  deathModalDelayTimer: number;
  bestTimeSeconds: number | null;
  bowDrawSoundPlayed: boolean;
  bowFullChargePlayed: boolean;
  bellPulses: Record<string, number>;
  rematchBossId: BossId | null;
  bossRush: {
    active: boolean;
    bossIndex: number;
    order: BossId[];
    elapsedSeconds: number;
    stageElapsedSeconds: number;
    bossSplitsMs: Partial<Record<BossId, number>>;
    deaths: number;
    completed: boolean;
    transitionTimer: number;
    pressureTimer: number;
    bestTimeSeconds: number | null;
    newRecord: boolean;
    launchedFromMenu: boolean;
    inTemple: boolean;
    bestSplitsMs: Partial<Record<BossId, number>>;
    lastSplitDelta: {
      bossId: BossId;
      splitMs: number;
      deltaMs: number | null;
      isBest: boolean;
      timer: number;
    } | null;
  };
  recallSoundCooldown: number;
  worldDrainProgress: number;
  guidingLight: GuidingLightState;
  trainingDummyHitTimer: number;
  trainingDummyHits: number;
  bossFightShotsFired: number;
  bossFightShotsHit: number;
  unlockedAchievements: string[];
  achievementToast: { id: string; timer: number } | null;
  tutorial: TutorialState;
}
