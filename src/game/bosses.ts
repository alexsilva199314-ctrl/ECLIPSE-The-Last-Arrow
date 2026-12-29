import { angleLerp, clamp, dist, normalize } from './math';
import { BossDifficultyManager } from './progression/BossDifficultyManager';
import { BossUnlockManager } from './progression/BossUnlockManager';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import {
  BOSS_RUSH_SPEED_THRESHOLD_SECONDS,
  type AchievementId,
} from './progression/MasterySeals';
import type { BossEntity, BossId, GameState, Hazard } from './types';
import {
  resolveBossWeakPointWorld,
  WEAK_POINT_SPECS,
  type BossWeakPointWorld,
} from './weakPoints';
import { ARENAS, PASSAGES } from './world';

function makeLimb(hx: number, hy: number) {
  return {
    x: hx,
    y: hy,
    homeX: hx,
    homeY: hy,
    targetX: hx,
    targetY: hy,
    state: 'idle' as const,
    scale: 1,
    flash: 0,
  };
}

function makeBaseBoss(
  id: BossId,
  x: number,
  y: number,
  angle: number,
  facing: number,
  radius: number,
  introDuration: number,
  submerged = 0
): BossEntity {
  const arena = ARENAS[id];
  const profile = BossDifficultyManager.getProfile(id);
  const weakSpec = WEAK_POINT_SPECS[id];
  return {
    id,
    element: arena.element,
    tier: arena.tier,
    name: arena.name,
    epithet: arena.epithet,
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    facing,
    radius,
    weakOffset: { x: weakSpec.offset.x, y: weakSpec.offset.y },
    weakRadius: weakSpec.radius,
    weakExposed: false,
    weakExposeAmount: 0,
    maxSeals: profile.maxSeals,
    sealsRemaining: profile.maxSeals,
    phase: 1,
    active: false,
    defeated: false,
    dying: false,
    deathTimer: 0,
    introTimer: 0,
    introDuration,
    state: 'sleep',
    stateTimer: 0,
    attackIndex: 0,
    comboStep: 0,
    cooldownTimer: 0.9 * profile.cooldownScale,
    hitFlash: 0,
    armorDeflectFlash: 0,
    submerged,
    shieldActive: false,
    arenaTransformLevel: 0,
    leftArm: makeLimb(x - 38, y + 6),
    rightArm: makeLimb(x + 38, y + 6),
    targetX: arena.center.x,
    targetY: arena.center.y,
    chargeDirX: Math.cos(angle),
    chargeDirY: Math.sin(angle),
    squashX: 1,
    squashY: 1,
    animTime: 0,
  };
}

export function createBosses(): Record<BossId, BossEntity> {
  return {
    // EARTH
    guardian: makeBaseBoss('guardian', ARENAS.guardian.center.x, ARENAS.guardian.center.y - 34, Math.PI / 2, 1, 26, 1.5),
    matriarch: makeBaseBoss('matriarch', ARENAS.matriarch.center.x, ARENAS.matriarch.center.y - 30, Math.PI / 2, 1, 28, 1.6),
    worldroot: makeBaseBoss('worldroot', ARENAS.worldroot.center.x, ARENAS.worldroot.center.y - 26, Math.PI / 2, 1, 32, 1.8),
    // NATURE
    stag: makeBaseBoss('stag', ARENAS.stag.center.x - 28, ARENAS.stag.center.y, 0, 1, 20, 1.4),
    choir: makeBaseBoss('choir', ARENAS.choir.center.x - 24, ARENAS.choir.center.y, 0, 1, 24, 1.55),
    saint: makeBaseBoss('saint', ARENAS.saint.center.x - 22, ARENAS.saint.center.y, 0, 1, 26, 1.75),
    // WATER
    king: makeBaseBoss('king', ARENAS.king.center.x, ARENAS.king.center.y, Math.PI, -1, 24, 1.6, 0.85),
    leviathan: makeBaseBoss('leviathan', ARENAS.leviathan.center.x, ARENAS.leviathan.center.y, Math.PI, -1, 25, 1.65, 0.65),
    tide: makeBaseBoss('tide', ARENAS.tide.center.x, ARENAS.tide.center.y, Math.PI, -1, 27, 1.85, 0.75),
    // FIRE
    colossus: makeBaseBoss('colossus', ARENAS.colossus.center.x, ARENAS.colossus.center.y + 34, -Math.PI / 2, 1, 25, 1.7),
    oracle: makeBaseBoss('oracle', ARENAS.oracle.center.x, ARENAS.oracle.center.y + 30, -Math.PI / 2, 1, 22, 1.65),
    furnace: makeBaseBoss('furnace', ARENAS.furnace.center.x, ARENAS.furnace.center.y - 36, -Math.PI / 2, 1, 30, 1.9),
  };
}

export function getBossWeakPointWorld(boss: BossEntity): BossWeakPointWorld {
  return resolveBossWeakPointWorld(boss);
}

function addHazard(
  state: GameState,
  partial: Omit<Hazard, 'id' | 'seed'>,
  skipBossRushBonus = false
): void {
  const inRush = state.bossRush.active && !skipBossRushBonus;
  const maxActiveHazards = state.bossRush.active ? 18 : 18;
  const isSignatureMechanic = partial.kind === 'flood_surge' || partial.kind === 'tide_ring';

  // Hard cap active hazards so multi-volley Tier 3 fights & Boss Rush remain intense yet always readable
  if (state.hazards.length >= maxActiveHazards) {
    const cullIdx = state.hazards.findIndex(
      (h) => h.kind !== 'flood_surge' && h.kind !== 'tide_ring' && h.phase === 'active'
    );
    if (cullIdx >= 0) {
      state.hazards.splice(cullIdx, 1);
    } else if (!isSignatureMechanic) {
      return;
    }
  }

  const isProjectile =
    partial.kind === 'rock' ||
    partial.kind === 'spirit_orb' ||
    partial.kind === 'fire_wave' ||
    partial.kind === 'crystal_shard' ||
    partial.kind === 'tidal_wall';
  const isGroundBurst =
    partial.kind === 'shockwave' ||
    partial.kind === 'geyser' ||
    partial.kind === 'ember_fissure' ||
    partial.kind === 'root_spike' ||
    partial.kind === 'thorn_bloom' ||
    partial.kind === 'stone_pillar' ||
    partial.kind === 'cinder_ring' ||
    partial.kind === 'delayed_bomb';

  const baseTelegraph =
    inRush && partial.telegraphDuration > 0
      ? Math.max(0.46, partial.telegraphDuration * 0.84)
      : partial.telegraphDuration;
  const baseVx = inRush && isProjectile ? partial.vx * 1.12 : partial.vx;
  const baseVy = inRush && isProjectile ? partial.vy * 1.12 : partial.vy;

  state.hazards.push({
    ...partial,
    vx: baseVx,
    vy: baseVy,
    telegraphTimer: inRush && partial.telegraphTimer > 0 ? baseTelegraph : partial.telegraphTimer,
    telegraphDuration: baseTelegraph,
    id: state.nextHazardId++,
    seed: (state.nextHazardId * 2654435761) >>> 0,
  });

  if (!inRush || state.hazards.length >= maxActiveHazards - 2) return;

  // Boss Rush Skill Amplification: projectiles fire in crisp 3-way fans, ground AoEs spawn staggered flank bursts
  if (isProjectile && (Math.abs(baseVx) > 1 || Math.abs(baseVy) > 1)) {
    const spreadAngles = [-0.26, 0.26];
    for (const delta of spreadAngles) {
      if (state.hazards.length >= maxActiveHazards) break;
      const c = Math.cos(delta);
      const s = Math.sin(delta);
      const rvx = baseVx * c - baseVy * s;
      const rvy = baseVx * s + baseVy * c;
      state.hazards.push({
        ...partial,
        vx: rvx,
        vy: rvy,
        angle: Math.atan2(rvy, rvx),
        id: state.nextHazardId++,
        seed: (state.nextHazardId * 2654435761) >>> 0,
      });
    }
  } else if (isGroundBurst && state.activeBossId && state.hazards.length < maxActiveHazards) {
    const arena = ARENAS[state.activeBossId];
    const dir = normalize(state.player.x - partial.x, state.player.y - partial.y);
    const angle = dir.x === 0 && dir.y === 0 ? state.time * 1.9 : Math.atan2(dir.y, dir.x) + 0.55;
    const fx = clamp(
      partial.x + Math.cos(angle) * 52,
      arena.bounds.x + 28,
      arena.bounds.x + arena.bounds.w - 28
    );
    const fy = clamp(
      partial.y + Math.sin(angle) * 52,
      arena.bounds.y + 28,
      arena.bounds.y + arena.bounds.h - 28
    );
    const extraTele = Math.max(0.56, baseTelegraph + 0.16);
    state.hazards.push({
      ...partial,
      x: fx,
      y: fy,
      telegraphTimer: extraTele,
      telegraphDuration: extraTele,
      id: state.nextHazardId++,
      seed: (state.nextHazardId * 2654435761) >>> 0,
    });
  }
}

function spawnBossRushPressureSkill(state: GameState, boss: BossEntity): void {
  const arena = ARENAS[boss.id];
  const px = clamp(state.player.x, arena.bounds.x + 30, arena.bounds.x + arena.bounds.w - 30);
  const py = clamp(state.player.y, arena.bounds.y + 30, arena.bounds.y + arena.bounds.h - 30);

  if (boss.element === 'earth') {
    addHazard(
      state,
      {
        kind: 'shockwave',
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        radius: 8,
        maxRadius: 34,
        innerRadius: 0,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.72,
        telegraphDuration: 0.72,
        activeTimer: 0,
        activeDuration: 0.3,
        phase: 'telegraph',
        color: '#62e0f5',
        secondaryColor: '#ffe28a',
      },
      true
    );
  } else if (boss.element === 'nature') {
    const baseAngle = Math.atan2(py - boss.y, px - boss.x);
    for (const off of [-0.28, 0, 0.28]) {
      const a = baseAngle + off;
      addHazard(
        state,
        {
          kind: 'spirit_orb',
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a) * 145,
          vy: Math.sin(a) * 145,
          radius: 7,
          maxRadius: 7,
          innerRadius: 0,
          angle: a,
          arcSpread: Math.PI * 2,
          telegraphTimer: 0,
          telegraphDuration: 0,
          activeTimer: 0,
          activeDuration: 2.3,
          phase: 'active',
          color: '#76e6c1',
          secondaryColor: '#d9fff0',
        },
        true
      );
    }
  } else if (boss.element === 'water') {
    addHazard(
      state,
      {
        kind: 'geyser',
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        radius: 10,
        maxRadius: 32,
        innerRadius: 0,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.74,
        telegraphDuration: 0.74,
        activeTimer: 0,
        activeDuration: 0.36,
        phase: 'telegraph',
        color: '#6bc5e8',
        secondaryColor: '#dff8ff',
      },
      true
    );
  } else {
    addHazard(
      state,
      {
        kind: 'delayed_bomb',
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        radius: 10,
        maxRadius: 36,
        innerRadius: 0,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.85,
        telegraphDuration: 0.85,
        activeTimer: 0,
        activeDuration: 0.34,
        phase: 'telegraph',
        color: '#ff6b2b',
        secondaryColor: '#ffdf7e',
      },
      true
    );
  }
}

function spawnParticleBurst(
  state: GameState,
  x: number,
  y: number,
  count: number,
  color: string,
  speedMin: number,
  speedMax: number,
  life = 0.5,
  size = 2,
  glow = true
): void {
  for (let i = 0; i < count; i++) {
    const p = state.particles[state.particleCursor];
    state.particleCursor = (state.particleCursor + 1) % state.particles.length;
    const a = Math.random() * Math.PI * 2;
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = 2 + Math.random() * 6;
    p.vx = Math.cos(a) * sp;
    p.vy = Math.sin(a) * sp;
    p.vz = 15 + Math.random() * 35;
    p.size = size + (Math.random() > 0.65 ? 1 : 0);
    p.color = color;
    p.alpha = 1;
    p.life = 0;
    p.maxLife = life * (0.7 + Math.random() * 0.6);
    p.gravity = 90;
    p.glow = glow;
  }
}

function spawnWeakPointMote(state: GameState, boss: BossEntity): void {
  const weak = resolveBossWeakPointWorld(boss);
  const p = state.particles[state.particleCursor];
  state.particleCursor = (state.particleCursor + 1) % state.particles.length;
  p.active = true;
  if (weak.directional) {
    // Spawn gently along the open shooting cone and drift smoothly inward toward the exposed weak point
    const spread = (Math.random() - 0.5) * weak.halfArcRad * 0.85;
    const angle = weak.openAngle + spread;
    const r = 14 + Math.random() * 14;
    p.x = weak.x + Math.cos(angle) * r;
    p.y = weak.y + Math.sin(angle) * r;
    const speed = 20 + Math.random() * 18;
    p.vx = -Math.cos(angle) * speed;
    p.vy = -Math.sin(angle) * speed;
    p.vz = 6 + Math.random() * 8;
  } else {
    // Gentle 360-degree rising glow motes around omni-directional cores
    const angle = Math.random() * Math.PI * 2;
    const r = 4 + Math.random() * (weak.radius * 0.7);
    p.x = weak.x + Math.cos(angle) * r;
    p.y = weak.y + Math.sin(angle) * r;
    p.vx = Math.cos(angle) * (8 + Math.random() * 12);
    p.vy = Math.sin(angle) * (8 + Math.random() * 12) - 8;
    p.vz = 10 + Math.random() * 12;
  }
  p.z = 4;
  p.size = Math.random() > 0.45 ? 2 : 1;
  p.color = Math.random() > 0.38 ? weak.spec.particleColor : '#fff6d1';
  p.alpha = 0.88;
  p.life = 0;
  p.maxLife = 0.42 + Math.random() * 0.25;
  p.gravity = 0;
  p.glow = true;
}

function elementDeathColor(element: BossEntity['element']): string {
  switch (element) {
    case 'earth':
      return '#f0ca68';
    case 'nature':
      return '#76e6a8';
    case 'water':
      return '#6bc5e8';
    case 'fire':
      return '#ff8a42';
  }
}

export function getSafeMemorialPosition(boss: BossEntity): { x: number; y: number } {
  // Clamp Water bosses out of their inner pools onto their northern dry rune dais
  if (boss.id === 'king' || boss.id === 'leviathan' || boss.id === 'tide') {
    const arena = ARENAS[boss.id];
    return { x: arena.center.x, y: arena.center.y - 84 };
  }
  return { x: boss.x, y: boss.y };
}

export function unlockMasterySeal(state: GameState, id: AchievementId): boolean {
  if (state.unlockedAchievements.includes(id)) return false;
  state.unlockedAchievements.push(id);
  state.achievementToast = { id, timer: 3.6 };
  state.soundQueue.push({ type: 'seal_ignite', intensity: 0.75 });
  return true;
}

export function triggerBossHit(
  state: GameState,
  boss: BossEntity,
  hitX: number,
  hitY: number,
  isRecallHit = false
): 'killed' | 'phase_break' {
  const weakSpec = WEAK_POINT_SPECS[boss.id];
  boss.sealsRemaining = Math.max(0, boss.sealsRemaining - 1);
  state.bossFightShotsHit += 1;
  boss.hitFlash = isRecallHit ? 0.36 : 0.28;
  boss.armorDeflectFlash = 0;
  boss.squashX = isRecallHit ? 1.36 : 1.28;
  boss.squashY = isRecallHit ? 0.7 : 0.76;
  state.hitstopTimer = isRecallHit ? 0.145 : 0.095;
  state.shakeTrauma = Math.min(1, state.shakeTrauma + (isRecallHit ? 1.0 : 0.95));
  state.flashAlpha = isRecallHit ? 0.78 : 0.64;
  state.flashColor = isRecallHit ? '#fff0b3' : boss.element === 'fire' ? '#ffda8a' : '#f2f8ff';
  state.soundQueue.push({
    type: isRecallHit ? 'boss_recall_hit' : 'boss_hit',
    intensity: 1,
  });

  if (isRecallHit) {
    unlockMasterySeal(state, 'recall_master');
  }

  spawnParticleBurst(state, hitX, hitY, isRecallHit ? 46 : 30, '#fff1b8', 50, isRecallHit ? 210 : 175, 0.85, 2, true);
  spawnParticleBurst(state, hitX, hitY, isRecallHit ? 30 : 22, weakSpec.impactColor, 34, 145, 0.7, 2, true);
  if (isRecallHit) {
    spawnParticleBurst(state, hitX, hitY, 18, '#ffd466', 75, 225, 0.65, 2, true);
  }

  if (boss.sealsRemaining <= 0) {
    if (
      state.bossFightShotsFired > 0 &&
      state.bossFightShotsFired === state.bossFightShotsHit
    ) {
      unlockMasterySeal(state, 'sharpshooter');
    }
    if (state.bossRush.active) {
      const splitMs = Math.max(100, Math.round(state.bossRush.stageElapsedSeconds * 1000));
      state.bossRush.bossSplitsMs[boss.id] = splitMs;
      const prevBest = state.bossRush.bestSplitsMs[boss.id];
      const deltaMs = prevBest !== undefined ? splitMs - prevBest : null;
      const isBest = prevBest === undefined || splitMs < prevBest;
      if (isBest) {
        state.bossRush.bestSplitsMs[boss.id] = splitMs;
      }
      state.bossRush.lastSplitDelta = {
        bossId: boss.id,
        splitMs,
        deltaMs,
        isBest,
        timer: 2.8,
      };
    }
    boss.dying = true;
    boss.deathTimer = 2.05;
    boss.weakExposed = false;
    boss.shieldActive = false;
    boss.telegraphLine = undefined;
    boss.clones = undefined;
    state.hazards = [];
    state.soundQueue.push({ type: 'boss_die', intensity: 1 });
    state.soundQueue.push({ type: 'seal_ignite', intensity: 0.9 });
    return 'killed';
  }

  // Phase transition for multi-seal bosses (Tier 2 -> Phase 2, Tier 3 -> Phase 2 & 3)
  boss.phase = boss.maxSeals - boss.sealsRemaining + 1;
  boss.comboStep = 0;
  boss.weakExposed = false;
  boss.shieldActive = false;
  boss.state = 'phase_roar';
  boss.stateTimer = 1.25;
  boss.telegraphLine = undefined;
  boss.clones = undefined;
  state.hazards = [];
  state.soundQueue.push({ type: 'boss_roar', intensity: 1 });
  spawnParticleBurst(state, boss.x, boss.y, 28, elementDeathColor(boss.element), 50, 175, 0.85, 3, true);
  return 'phase_break';
}

export function stepBossAI(state: GameState, boss: BossEntity, dt: number): void {
  boss.animTime += dt;
  boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  boss.armorDeflectFlash = Math.max(0, boss.armorDeflectFlash - dt);
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 10);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 10);

  const canExpose = boss.weakExposed && !boss.shieldActive && !boss.dying && !boss.defeated;
  const targetExpose = canExpose ? 1 : 0;
  const exposeRate = canExpose ? 7.2 : 5.2;
  boss.weakExposeAmount += (targetExpose - boss.weakExposeAmount) * Math.min(1, dt * exposeRate);
  if (Math.abs(targetExpose - boss.weakExposeAmount) < 0.01) {
    boss.weakExposeAmount = targetExpose;
  }

  if (canExpose && boss.weakExposeAmount > 0.35 && Math.random() < dt * 10) {
    spawnWeakPointMote(state, boss);
  }

  if (boss.tier === 3 && boss.phase >= 2) {
    const targetShift = boss.phase >= 3 ? 1 : 0.5;
    boss.arenaTransformLevel += (targetShift - boss.arenaTransformLevel) * Math.min(1, dt * 1.4);
  }

  if (boss.defeated) return;

  if (boss.dying) {
    boss.deathTimer -= dt;
    if (Math.random() < dt * 28) {
      spawnParticleBurst(
        state,
        boss.x + (Math.random() - 0.5) * 48,
        boss.y + (Math.random() - 0.5) * 38,
        2,
        elementDeathColor(boss.element),
        25,
        90,
        0.65,
        2,
        true
      );
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.08);
    }
    if (boss.deathTimer <= 0) {
      const isBossRush = state.bossRush.active;
      const isRematch = state.rematchBossId === boss.id;
      boss.defeated = true;
      boss.dying = false;
      boss.active = false;

      if (isBossRush) {
        if (state.bossRush.bossSplitsMs[boss.id] === undefined) {
          state.bossRush.bossSplitsMs[boss.id] = Math.max(
            100,
            Math.round(state.bossRush.stageElapsedSeconds * 1000)
          );
        }
        state.activeBossId = null;
        state.hazards = [];
        state.bossBannerVictory = { bossId: boss.id, name: boss.name, timer: 2.0 };
        state.flashAlpha = 0.56;
        state.flashColor = '#fff4d6';
        spawnParticleBurst(state, boss.x, boss.y, 44, '#ffe8b0', 30, 155, 1.25, 2, true);

        if (state.bossRush.bossIndex + 1 >= state.bossRush.order.length) {
          let totalSplitMs = 0;
          for (const id of state.bossRush.order) {
            const split = state.bossRush.bossSplitsMs[id] ?? 100;
            state.bossRush.bossSplitsMs[id] = split;
            totalSplitMs += split;
          }
          state.bossRush.elapsedSeconds = Math.max(state.bossRush.elapsedSeconds, totalSplitMs / 1000);
          state.bossRush.active = false;
          state.bossRush.completed = true;
          state.bossRush.transitionTimer = 0;
          const prevBest = state.bossRush.bestTimeSeconds;
          if (prevBest === null || state.bossRush.elapsedSeconds < prevBest) {
            state.bossRush.bestTimeSeconds = state.bossRush.elapsedSeconds;
            state.bossRush.newRecord = true;
          } else {
            state.bossRush.newRecord = false;
          }
          unlockMasterySeal(state, 'boss_rush_clear');
          if (state.bossRush.deaths === 0) {
            unlockMasterySeal(state, 'boss_rush_deathless');
          }
          if (state.bossRush.elapsedSeconds < BOSS_RUSH_SPEED_THRESHOLD_SECONDS) {
            unlockMasterySeal(state, 'boss_rush_speed');
          }
          state.bossRushModalOpen = true;
          state.soundQueue.push({ type: 'victory_chord', intensity: 1 });
        } else {
          state.bossRush.transitionTimer = 1.85;
          state.soundQueue.push({ type: 'memorial_chime', intensity: 1 });
        }
        return;
      }

      if (isRematch) {
        state.rematchBossId = null;
        state.activeBossId = null;
        state.memorialMusicTimer = 6.0;
        state.bossBannerVictory = { bossId: boss.id, name: boss.name, timer: 3.4 };
        state.flashAlpha = 0.52;
        state.flashColor = '#fff4d6';
        spawnParticleBurst(state, boss.x, boss.y, 40, '#ffe8b0', 30, 150, 1.25, 2, true);
        state.soundQueue.push({ type: 'memorial_chime', intensity: 1 });
        return;
      }

      if (!state.defeatedBosses.includes(boss.id)) {
        state.defeatedBosses.push(boss.id);
      }

      // Permanent memorial monument
      const memPos = getSafeMemorialPosition(boss);
      if (!state.memorials.some((m) => m.bossId === boss.id)) {
        state.memorials.push({
          bossId: boss.id,
          x: memPos.x,
          y: memPos.y,
          emergeProgress: 0,
        });
      }

      const allDefeated = ALL_BOSS_IDS.every((id) => state.defeatedBosses.includes(id));

      // Unlock sealed elemental passage(s) (or Ancient Throne passage when 12/12 fall!)
      const newlyUnlocked = BossUnlockManager.getPassagesUnlockedByBoss(boss.id, state.defeatedBosses);
      for (const pid of newlyUnlocked) {
        if (!state.unlockedPassages.includes(pid)) {
          state.unlockedPassages.push(pid);
          const def = PASSAGES[pid];
          state.passageAnims.push(BossUnlockManager.createUnlockAnimation(def));
          if (!allDefeated && pid !== 'throne_gate') {
            state.passageBanner = { passageId: pid, element: def.element, timer: 4.4 };
            state.soundQueue.push({ type: 'passage_unlock', intensity: 1 });
          }
          spawnParticleBurst(
            state,
            def.rect.x + def.rect.w / 2,
            def.rect.y + def.rect.h / 2,
            32,
            BossUnlockManager.getElementColor(def.element),
            24,
            115,
            1.1,
            2,
            true
          );
        }
      }

      // When the 12th guardian falls, show NO victory or passage banner:
      // the world quietly loses its color and the golden guiding light awakens.
      state.memorialMusicTimer = allDefeated ? 2.0 : 9.0;
      if (!allDefeated) {
        state.bossBannerVictory = { bossId: boss.id, name: boss.name, timer: 3.4 };
      } else {
        state.bossBannerVictory = null;
        state.passageBanner = null;
      }
      state.activeBossId = null;
      state.flashAlpha = allDefeated ? 0.36 : 0.55;
      state.flashColor = allDefeated ? '#cfd4de' : '#fff4d6';
      spawnParticleBurst(state, boss.x, boss.y, 44, allDefeated ? '#d8dde6' : '#ffe8b0', 30, 155, 1.3, 2, true);
      spawnParticleBurst(state, memPos.x, memPos.y, 26, '#e6c373', 18, 90, 1.2, 2, true);
      state.soundQueue.push({ type: 'memorial_chime', intensity: allDefeated ? 0.65 : 1 });
      // IMPORTANT: NEVER set victoryDelayTimer here. When all 12 guardians fall,
      // the world gradually drains of color and the golden light guides the player to the Ancient Throne.
    }
    return;
  }

  if (!boss.active) return;

  if (boss.introTimer > 0) {
    boss.introTimer = Math.max(0, boss.introTimer - dt);
    if (boss.element === 'water') {
      boss.submerged = Math.max(0, (boss.introTimer / boss.introDuration) * 0.8);
    }
    if (boss.introTimer === 0) {
      boss.state = 'idle';
      boss.cooldownTimer = 0.65;
      boss.weakExposed = false;
    }
    return;
  }

  if (boss.state === 'phase_roar') {
    boss.stateTimer -= dt;
    boss.weakExposed = false;
    if (Math.random() < dt * 22) {
      spawnParticleBurst(state, boss.x, boss.y, 1, elementDeathColor(boss.element), 35, 125, 0.45, 2, true);
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.cooldownTimer = 0.48;
    }
    return;
  }

  const inBossRush = state.bossRush.active;
  // Awakened Boss Rush scaling: tighter vulnerability windows (1.48x Tier 1-2, 1.36x Tier 3 for readable mastery),
  // aggressive cooldowns (1.55x), snappier attack flow (1.18x), and periodic elemental pressure
  const vulnSpeedup = boss.tier === 3 ? 1.36 : 1.48;
  const aiDt = !inBossRush
    ? dt
    : boss.weakExposed
      ? dt * vulnSpeedup
      : boss.state === 'idle'
        ? dt * 1.55
        : dt * 1.18;

  if (inBossRush) {
    state.bossRush.pressureTimer -= dt;
    if (state.bossRush.pressureTimer <= 0 && state.hazards.length < 15) {
      state.bossRush.pressureTimer = 2.25;
      spawnBossRushPressureSkill(state, boss);
    }
  }

  switch (boss.id) {
    case 'guardian':
      stepGuardian(state, boss, aiDt);
      break;
    case 'matriarch':
      stepMatriarch(state, boss, aiDt);
      break;
    case 'worldroot':
      stepWorldroot(state, boss, aiDt);
      break;
    case 'stag':
      stepStag(state, boss, aiDt);
      break;
    case 'choir':
      stepChoir(state, boss, aiDt);
      break;
    case 'saint':
      stepSaint(state, boss, aiDt);
      break;
    case 'king':
      stepDrownedKing(state, boss, aiDt);
      break;
    case 'leviathan':
      stepLeviathan(state, boss, aiDt);
      break;
    case 'tide':
      stepNamelessTide(state, boss, aiDt);
      break;
    case 'colossus':
      stepColossus(state, boss, aiDt);
      break;
    case 'oracle':
      stepOracle(state, boss, aiDt);
      break;
    case 'furnace':
      stepFurnace(state, boss, aiDt);
      break;
  }
}

// ============================================================================
// EARTH PATH: 1. GUARDIAN, 2. BURIED MATRIARCH, 3. WORLDROOT TITAN
// ============================================================================

function stepGuardian(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.guardian;

  if (boss.state === 'idle') {
    const desiredX = clamp(px, arena.center.x - 110, arena.center.x + 110);
    boss.x += (desiredX - boss.x) * Math.min(1, dt * 0.9);
    boss.y += (arena.center.y - 36 - boss.y) * Math.min(1, dt * 1.4);
  }
  boss.leftArm.homeX = boss.x - 42;
  boss.leftArm.homeY = boss.y + 10;
  boss.rightArm.homeX = boss.x + 42;
  boss.rightArm.homeY = boss.y + 10;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.leftArm.x += (boss.leftArm.homeX - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.leftArm.homeY - boss.leftArm.y) * Math.min(1, dt * 5);
    boss.rightArm.x += (boss.rightArm.homeX - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.rightArm.homeY - boss.rightArm.y) * Math.min(1, dt * 5);
    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        const slamWindup = state.bossRush.active ? 0.68 : 0.84;
        boss.state = 'slam_windup';
        boss.stateTimer = slamWindup;
        boss.targetX = clamp(px, arena.bounds.x + 60, arena.bounds.x + arena.bounds.w - 60);
        boss.targetY = clamp(py, arena.bounds.y + 64, arena.bounds.y + arena.bounds.h - 40);
        boss.facing = px < boss.x ? -1 : 1;
        addHazard(state, {
          kind: 'shockwave',
          x: boss.targetX,
          y: boss.targetY,
          vx: 0,
          vy: 0,
          radius: 8,
          maxRadius: 46,
          innerRadius: 0,
          angle: 0,
          arcSpread: Math.PI * 2,
          telegraphTimer: slamWindup,
          telegraphDuration: slamWindup,
          activeTimer: 0,
          activeDuration: 0.35,
          phase: 'telegraph',
          color: '#62e0f5',
          secondaryColor: '#ffe28a',
        });
      } else if (cycle === 1) {
        boss.state = 'rocks_windup';
        boss.stateTimer = 0.85;
        boss.weakExposed = true;
      } else {
        boss.state = 'double_windup';
        boss.stateTimer = 0.78;
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'slam_windup') {
    boss.stateTimer -= dt;
    const arm = boss.facing < 0 ? boss.leftArm : boss.rightArm;
    arm.x += (boss.targetX - arm.x) * Math.min(1, dt * 4.5);
    arm.y += (boss.targetY - 36 - arm.y) * Math.min(1, dt * 4.5);
    if (boss.stateTimer <= 0) {
      arm.x = boss.targetX;
      arm.y = boss.targetY;
      boss.state = 'slam_impact';
      boss.stateTimer = 0.5;
      boss.squashX = 1.15;
      boss.squashY = 0.88;
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.55);
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.9 });
      state.decals.push({ x: boss.targetX, y: boss.targetY, radius: 22, kind: 'crack', alpha: 0.7 });
      spawnParticleBurst(state, boss.targetX, boss.targetY, 18, '#8d999a', 35, 110, 0.55, 2, false);
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.targetX,
        y: boss.targetY,
        vx: 0,
        vy: 0,
        radius: 18,
        maxRadius: 148,
        innerRadius: 4,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.34,
        telegraphDuration: 0.34,
        activeTimer: 0,
        activeDuration: 1.25,
        phase: 'telegraph',
        color: '#62e0f5',
        secondaryColor: '#a6bac0',
      });
    }
  } else if (boss.state === 'slam_impact') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.cooldownTimer = 0.85;
    }
  } else if (boss.state === 'rocks_windup') {
    boss.stateTimer -= dt;
    boss.leftArm.y += (boss.y - 34 - boss.leftArm.y) * Math.min(1, dt * 6);
    boss.rightArm.y += (boss.y - 34 - boss.rightArm.y) * Math.min(1, dt * 6);
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = 2.05;
      boss.weakExposed = true;
      state.soundQueue.push({ type: 'boss_roar', intensity: 0.65 });
      const baseAngle = Math.atan2(py - boss.y, px - boss.x);
      for (let i = 0; i < 5; i++) {
        const a = baseAngle + (i - 2) * 0.26;
        addHazard(state, {
          kind: 'rock',
          x: boss.x + Math.cos(a) * 28,
          y: boss.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 150,
          vy: Math.sin(a) * 150,
          radius: 9,
          maxRadius: 9,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.28,
          telegraphDuration: 0.28,
          activeTimer: 0,
          activeDuration: 2.2,
          phase: 'telegraph',
          color: '#7a878c',
          secondaryColor: '#62e0f5',
        });
      }
    }
  } else if (boss.state === 'double_windup') {
    boss.stateTimer -= dt;
    boss.leftArm.y += (boss.y - 42 - boss.leftArm.y) * Math.min(1, dt * 6);
    boss.rightArm.y += (boss.y - 42 - boss.rightArm.y) * Math.min(1, dt * 6);
    if (boss.stateTimer <= 0) {
      boss.leftArm.y = boss.y + 34;
      boss.rightArm.y = boss.y + 34;
      boss.state = 'recover';
      boss.stateTimer = 2.6;
      boss.weakExposed = true;
      boss.squashX = 1.2;
      boss.squashY = 0.82;
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.72);
      state.soundQueue.push({ type: 'boss_slam', intensity: 1 });
      state.decals.push({ x: boss.x, y: boss.y + 26, radius: 34, kind: 'crack', alpha: 0.8 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y + 20,
        vx: 0,
        vy: 0,
        radius: 26,
        maxRadius: 215,
        innerRadius: 12,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.34,
        telegraphDuration: 0.34,
        activeTimer: 0,
        activeDuration: 1.55,
        phase: 'telegraph',
        color: '#62e0f5',
        secondaryColor: '#ffe28a',
      });
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    boss.leftArm.x += (boss.leftArm.homeX - 18 - boss.leftArm.x) * Math.min(1, dt * 3);
    boss.leftArm.y += (boss.leftArm.homeY + 14 - boss.leftArm.y) * Math.min(1, dt * 3);
    boss.rightArm.x += (boss.rightArm.homeX + 18 - boss.rightArm.x) * Math.min(1, dt * 3);
    boss.rightArm.y += (boss.rightArm.homeY + 14 - boss.rightArm.y) * Math.min(1, dt * 3);
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.75;
    }
  }
}

function stepMatriarch(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.matriarch;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('matriarch', boss.phase);

  if (boss.state === 'idle') {
    const desiredX = clamp(px, arena.center.x - 105, arena.center.x + 105);
    boss.x += (desiredX - boss.x) * Math.min(1, dt * 1.15 * tempo);
    boss.y += (arena.center.y - 26 - boss.y) * Math.min(1, dt * 1.3);
  }
  boss.leftArm.homeX = boss.x - 46;
  boss.leftArm.homeY = boss.y + 8;
  boss.rightArm.homeX = boss.x + 46;
  boss.rightArm.homeY = boss.y + 8;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.shieldActive = boss.phase >= 2 && boss.cooldownTimer > 0.25;
    boss.leftArm.x += (boss.leftArm.homeX - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.leftArm.homeY - boss.leftArm.y) * Math.min(1, dt * 5);
    boss.rightArm.x += (boss.rightArm.homeX - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.rightArm.homeY - boss.rightArm.y) * Math.min(1, dt * 5);
    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      boss.shieldActive = false;
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Summoned stone pillars around player (kept clear of the boss's own chest)
        boss.state = 'pillars_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.66 / tempo);
        const count = boss.phase >= 2 ? 6 : 4;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + boss.animTime;
          let sx = clamp(px + (i === 0 ? 0 : Math.cos(a) * 64), arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48);
          let sy = clamp(py + (i === 0 ? 0 : Math.sin(a) * 58), arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 42);
          if (dist(sx, sy, boss.x, boss.y) < 68) {
            const away = normalize(sx - boss.x, sy - boss.y);
            const dirX = away.x === 0 && away.y === 0 ? Math.cos(a) : away.x;
            const dirY = away.x === 0 && away.y === 0 ? Math.sin(a) : away.y;
            sx = clamp(boss.x + dirX * 72, arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48);
            sy = clamp(boss.y + dirY * 72, arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 42);
          }
          addHazard(state, {
            kind: 'stone_pillar',
            x: sx,
            y: sy,
            vx: 0,
            vy: 0,
            radius: 22,
            maxRadius: 24,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.56 + i * 0.08,
            telegraphDuration: 0.56 + i * 0.08,
            activeTimer: 0,
            activeDuration: 2.0,
            phase: 'telegraph',
            color: '#c49652',
            secondaryColor: '#5c524a',
            blocksArrow: true,
          });
        }
      } else if (cycle === 1) {
        // Twin seismic limb slams with clear ground impact telegraphs
        boss.state = 'dual_slam_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.72 / tempo);
        boss.targetX = clamp(px, arena.bounds.x + 70, arena.bounds.x + arena.bounds.w - 70);
        boss.targetY = clamp(py, arena.bounds.y + 64, arena.bounds.y + arena.bounds.h - 44);
        for (const ox of [-36, 36]) {
          addHazard(state, {
            kind: 'shockwave',
            x: boss.targetX + ox,
            y: boss.targetY,
            vx: 0,
            vy: 0,
            radius: 8,
            maxRadius: 32,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: boss.stateTimer,
            telegraphDuration: boss.stateTimer,
            activeTimer: 0,
            activeDuration: 0.28,
            phase: 'telegraph',
            color: '#e0ad48',
            secondaryColor: '#fff1bf',
          });
        }
      } else {
        // Protective barrier shatter -> wide mineral heart exposure
        boss.state = 'seismic_wave_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.7 / tempo);
        boss.shieldActive = true;
      }
    }
  } else if (boss.state === 'pillars_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.85 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.45);
      if (boss.phase >= 2) {
        // Phase 2 keeps mineral shell closed after pillar summon and fires a quick 3-rock pressure volley
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        for (let i = 0; i < 3; i++) {
          const a = baseA + (i - 1) * 0.22;
          addHazard(state, {
            kind: 'rock',
            x: boss.x + Math.cos(a) * 26,
            y: boss.y + Math.sin(a) * 26,
            vx: Math.cos(a) * 196 * tempo,
            vy: Math.sin(a) * 196 * tempo,
            radius: 9,
            maxRadius: 9,
            innerRadius: 0,
            angle: a,
            arcSpread: 0,
            telegraphTimer: 0.24,
            telegraphDuration: 0.24,
            activeTimer: 0,
            activeDuration: 2.1,
            phase: 'telegraph',
            color: '#9c866e',
            secondaryColor: '#f0ca68',
          });
        }
        boss.weakExposed = false;
        boss.state = 'idle';
        boss.cooldownTimer = 0.36 / tempo;
      } else {
        boss.state = 'recover';
        boss.stateTimer = 1.5;
        boss.weakExposed = true;
      }
    }
  } else if (boss.state === 'dual_slam_windup') {
    boss.stateTimer -= dt;
    boss.leftArm.x += (boss.targetX - 38 - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.targetY - 36 - boss.leftArm.y) * Math.min(1, dt * 5);
    boss.rightArm.x += (boss.targetX + 38 - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.targetY - 36 - boss.rightArm.y) * Math.min(1, dt * 5);
    if (boss.stateTimer <= 0) {
      boss.leftArm.y = boss.targetY;
      boss.rightArm.y = boss.targetY;
      state.soundQueue.push({ type: 'boss_slam', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.72);
      state.decals.push({ x: boss.targetX, y: boss.targetY, radius: 32, kind: 'rupture', alpha: 0.8 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.targetX,
        y: boss.targetY,
        vx: 0,
        vy: 0,
        radius: 18,
        maxRadius: 192,
        innerRadius: 6,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.3,
        telegraphDuration: 0.3,
        activeTimer: 0,
        activeDuration: 1.18,
        phase: 'telegraph',
        color: '#e0ad48',
        secondaryColor: '#fff1bf',
      });
      if (boss.phase >= 2) {
        for (const ox of [-58, 58]) {
          addHazard(state, {
            kind: 'shockwave',
            x: clamp(px + ox, arena.bounds.x + 52, arena.bounds.x + arena.bounds.w - 52),
            y: clamp(py, arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 44),
            vx: 0,
            vy: 0,
            radius: 8,
            maxRadius: 32,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.5,
            telegraphDuration: 0.5,
            activeTimer: 0,
            activeDuration: 0.28,
            phase: 'telegraph',
            color: '#e0ad48',
            secondaryColor: '#fff1bf',
          });
        }
      }
      boss.state = 'recover';
      boss.stateTimer = boss.phase >= 2 ? 1.32 : 1.55;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'seismic_wave_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.shieldActive = false;
      state.soundQueue.push({ type: 'boss_roar', intensity: 0.9 });
      const count = boss.phase >= 2 ? 9 : 6;
      const baseA = Math.atan2(py - boss.y, px - boss.x);
      for (let i = 0; i < count; i++) {
        const a = baseA + (i - (count - 1) / 2) * 0.2;
        addHazard(state, {
          kind: 'rock',
          x: boss.x + Math.cos(a) * 26,
          y: boss.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 204 * tempo,
          vy: Math.sin(a) * 204 * tempo,
          radius: 9,
          maxRadius: 9,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.24,
          telegraphDuration: 0.24,
          activeTimer: 0,
          activeDuration: 2.2,
          phase: 'telegraph',
          color: '#9c866e',
          secondaryColor: '#f0ca68',
        });
      }
      boss.state = 'recover';
      boss.stateTimer = boss.phase >= 2 ? 1.35 : 1.58;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.58 / tempo;
    }
  }
}

function stepWorldroot(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.worldroot;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('worldroot', boss.phase);
  const recoverTime = boss.phase >= 3 ? 1.36 : boss.phase === 2 ? 1.44 : 1.52;
  const requiredChain = 1;

  if (boss.state === 'idle') {
    const desiredX = clamp(px, arena.center.x - 120, arena.center.x + 120);
    boss.x += (desiredX - boss.x) * Math.min(1, dt * 1.25 * tempo);
    boss.y += (arena.center.y - 24 - boss.y) * Math.min(1, dt * 1.4);
  }
  boss.leftArm.homeX = boss.x - 52;
  boss.leftArm.homeY = boss.y + 8;
  boss.rightArm.homeX = boss.x + 52;
  boss.rightArm.homeY = boss.y + 8;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.leftArm.x += (boss.leftArm.homeX - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.leftArm.homeY - boss.leftArm.y) * Math.min(1, dt * 5);
    boss.rightArm.x += (boss.rightArm.homeX - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.rightArm.homeY - boss.rightArm.y) * Math.min(1, dt * 5);
    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Dual converging seismic fault ruptures + cross-flank pincer in Phase 2+
        boss.state = 'rupture_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.64 / tempo);
        const spikes = 4 + boss.phase;
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        for (let i = 0; i < spikes; i++) {
          const distR = 54 + i * 32;
          const a = baseA + (i % 2 === 0 ? 0 : i % 4 === 1 ? 0.34 : -0.34);
          addHazard(state, {
            kind: 'root_spike',
            x: clamp(boss.x + Math.cos(a) * distR, arena.bounds.x + 42, arena.bounds.x + arena.bounds.w - 42),
            y: clamp(boss.y + Math.sin(a) * distR, arena.bounds.y + 42, arena.bounds.y + arena.bounds.h - 36),
            vx: 0,
            vy: 0,
            radius: 20,
            maxRadius: 23,
            innerRadius: 0,
            angle: a,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.5 + i * 0.08,
            telegraphDuration: 0.5 + i * 0.08,
            activeTimer: 0,
            activeDuration: 0.62,
            phase: 'telegraph',
            color: '#e6c373',
            secondaryColor: '#5c4b37',
          });
        }
        if (boss.phase >= 2) {
          // Cross-fault pincer bisecting the player's lateral dodge corridor
          const perp = baseA + Math.PI / 2;
          for (const side of [-1, 1]) {
            addHazard(state, {
              kind: 'root_spike',
              x: clamp(px + Math.cos(perp) * 68 * side, arena.bounds.x + 44, arena.bounds.x + arena.bounds.w - 44),
              y: clamp(py + Math.sin(perp) * 68 * side, arena.bounds.y + 44, arena.bounds.y + arena.bounds.h - 40),
              vx: 0,
              vy: 0,
              radius: 20,
              maxRadius: 23,
              innerRadius: 0,
              angle: perp,
              arcSpread: Math.PI * 2,
              telegraphTimer: 0.66,
              telegraphDuration: 0.66,
              activeTimer: 0,
              activeDuration: 0.64,
              phase: 'telegraph',
              color: '#f0ca68',
              secondaryColor: '#5c4b37',
            });
          }
        }
      } else if (cycle === 1) {
        // Collapsing monolith ring + ground shockwaves (always clear of boss weak point)
        boss.state = 'collapse_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.7 / tempo);
        const count = boss.phase >= 3 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const ringAngle = (i / count) * Math.PI * 2 + boss.animTime * 0.6;
          let sx = clamp(
            px + Math.cos(ringAngle) * (i === 0 ? 22 : 92),
            arena.bounds.x + 56,
            arena.bounds.x + arena.bounds.w - 56
          );
          let sy = clamp(
            py + Math.sin(ringAngle) * (i === 0 ? 22 : 80),
            arena.bounds.y + 56,
            arena.bounds.y + arena.bounds.h - 42
          );
          if (dist(sx, sy, boss.x, boss.y) < 82) {
            const away = normalize(sx - boss.x, sy - boss.y);
            const dirX = away.x === 0 && away.y === 0 ? 1 : away.x;
            const dirY = away.x === 0 && away.y === 0 ? 0.5 : away.y;
            sx = clamp(boss.x + dirX * 86, arena.bounds.x + 56, arena.bounds.x + arena.bounds.w - 56);
            sy = clamp(boss.y + dirY * 86, arena.bounds.y + 56, arena.bounds.y + arena.bounds.h - 42);
          }
          addHazard(state, {
            kind: 'stone_pillar',
            x: sx,
            y: sy,
            vx: 0,
            vy: 0,
            radius: 22,
            maxRadius: 24,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.66 + (i % 2) * 0.1,
            telegraphDuration: 0.66 + (i % 2) * 0.1,
            activeTimer: 0,
            activeDuration: 1.65,
            phase: 'telegraph',
            color: '#d4ab55',
            secondaryColor: '#4a4e5c',
            blocksArrow: true,
          });
        }
      } else {
        // Primordial bedrock cataclysm: twin shockwaves + radial rock storm -> exposes core
        boss.state = 'cataclysm_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.7 / tempo);
      }
    }
  } else if (boss.state === 'rupture_windup' || boss.state === 'collapse_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.95 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.62);
      if (boss.state === 'rupture_windup' && boss.phase >= 2) {
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        const bolts = boss.phase >= 3 ? 5 : 3;
        for (let i = 0; i < bolts; i++) {
          const a = baseA + (i - (bolts - 1) / 2) * 0.24;
          addHazard(state, {
            kind: 'rock',
            x: boss.x + Math.cos(a) * 28,
            y: boss.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 182 * tempo,
            vy: Math.sin(a) * 182 * tempo,
            radius: 9,
            maxRadius: 9,
            innerRadius: 0,
            angle: a,
            arcSpread: 0,
            telegraphTimer: 0.42,
            telegraphDuration: 0.42,
            activeTimer: 0,
            activeDuration: 2.1,
            phase: 'telegraph',
            color: '#7a808d',
            secondaryColor: '#f0ca68',
          });
        }
      }
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.28, 0.4 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'cataclysm_windup') {
    boss.stateTimer -= dt;
    boss.leftArm.y += (boss.y - 44 - boss.leftArm.y) * Math.min(1, dt * 6);
    boss.rightArm.y += (boss.y - 44 - boss.rightArm.y) * Math.min(1, dt * 6);
    if (boss.stateTimer <= 0) {
      boss.leftArm.y = boss.y + 36;
      boss.rightArm.y = boss.y + 36;
      state.soundQueue.push({ type: 'boss_slam', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.85);
      state.decals.push({ x: boss.x, y: boss.y + 24, radius: 42, kind: 'rupture', alpha: 0.85 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y + 18,
        vx: 0,
        vy: 0,
        radius: 26,
        maxRadius: 265,
        innerRadius: 12,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.32,
        telegraphDuration: 0.32,
        activeTimer: 0,
        activeDuration: 1.45,
        phase: 'telegraph',
        color: '#f0ca68',
        secondaryColor: '#fff5d1',
      });
      // Phase 2 & 3 echo aftershock wave
      if (boss.phase >= 2) {
        addHazard(state, {
          kind: 'tide_ring',
          x: boss.x,
          y: boss.y + 18,
          vx: 0,
          vy: 0,
          radius: 26,
          maxRadius: 270,
          innerRadius: 12,
          angle: 0,
          arcSpread: Math.PI * 2,
          telegraphTimer: 0.78,
          telegraphDuration: 0.78,
          activeTimer: 0,
          activeDuration: 1.4,
          phase: 'telegraph',
          color: '#d9a441',
          secondaryColor: '#fff5d1',
        });
      }
      const count = 6 + boss.phase * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + boss.animTime * 0.4;
        addHazard(state, {
          kind: 'rock',
          x: boss.x + Math.cos(a) * 28,
          y: boss.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 168 * tempo,
          vy: Math.sin(a) * 168 * tempo,
          radius: 9,
          maxRadius: 9,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.44,
          telegraphDuration: 0.44,
          activeTimer: 0,
          activeDuration: 2.3,
          phase: 'telegraph',
          color: '#6e7582',
          secondaryColor: '#f0ca68',
        });
      }
      boss.comboStep = 0;
      boss.state = 'recover';
      boss.stateTimer = recoverTime + 0.08;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.52 / tempo;
    }
  }
}

// ============================================================================
// NATURE PATH: 1. HOLLOW STAG, 2. THORNED CHOIR, 3. ROOTBOUND SAINT
// ============================================================================

function stepStag(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.stag;
  const toPlayer = Math.atan2(py - boss.y, px - boss.x);

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.telegraphLine = undefined;
    boss.angle = angleLerp(boss.angle, toPlayer, Math.min(1, dt * 5));
    boss.facing = Math.cos(boss.angle) >= 0 ? 1 : -1;
    const orbitAngle = Math.atan2(boss.y - arena.center.y, boss.x - arena.center.x) + dt * 0.55;
    const tx = arena.center.x + Math.cos(orbitAngle) * 76;
    const ty = arena.center.y + Math.sin(orbitAngle) * 70;
    boss.x += (tx - boss.x) * Math.min(1, dt * 2.2);
    boss.y += (ty - boss.y) * Math.min(1, dt * 2.2);

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0 || cycle === 2) {
        boss.state = 'charge_windup';
        boss.stateTimer = 0.66;
        const dir = normalize(px - boss.x, py - boss.y);
        boss.chargeDirX = dir.x;
        boss.chargeDirY = dir.y;
        boss.angle = Math.atan2(dir.y, dir.x);
        boss.facing = dir.x >= 0 ? 1 : -1;
        state.soundQueue.push({ type: 'boss_roar', intensity: 0.7 });
      } else {
        boss.state = 'orb_windup';
        boss.stateTimer = 0.72;
        boss.weakExposed = true;
      }
    }
  } else if (boss.state === 'charge_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer > 0.34) {
      const dir = normalize(px - boss.x, py - boss.y);
      boss.chargeDirX = dir.x;
      boss.chargeDirY = dir.y;
      boss.angle = Math.atan2(dir.y, dir.x);
      boss.facing = dir.x >= 0 ? 1 : -1;
    }
    const progress = 1 - boss.stateTimer / 0.66;
    boss.telegraphLine = { x1: boss.x, y1: boss.y, x2: boss.x + boss.chargeDirX * 260, y2: boss.y + boss.chargeDirY * 260, progress };
    if (boss.stateTimer <= 0) {
      boss.state = 'charging';
      boss.stateTimer = 1.05;
      boss.telegraphLine = undefined;
      state.soundQueue.push({ type: 'boss_charge', intensity: 1 });
    }
  } else if (boss.state === 'charging') {
    boss.stateTimer -= dt;
    boss.x += boss.chargeDirX * 295 * dt;
    boss.y += boss.chargeDirY * 295 * dt;
    const distFromCenter = dist(boss.x, boss.y, arena.center.x, arena.center.y);
    if (distFromCenter >= 156) {
      const clampedDir = normalize(boss.x - arena.center.x, boss.y - arena.center.y);
      boss.x = arena.center.x + clampedDir.x * 132;
      boss.y = arena.center.y + clampedDir.y * 132;
      // Whip head inward toward the glade center on impact so the glowing brow sigil is always reachable
      boss.facing = boss.x > arena.center.x ? -1 : 1;
      boss.angle = boss.facing > 0 ? 0 : Math.PI;
      boss.state = 'stunned';
      boss.stateTimer = 2.65;
      boss.weakExposed = true;
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.75);
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.95 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 16,
        maxRadius: 96,
        innerRadius: 4,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.32,
        telegraphDuration: 0.32,
        activeTimer: 0,
        activeDuration: 0.9,
        phase: 'telegraph',
        color: '#76e6c1',
      });
    } else if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.cooldownTimer = 0.55;
    }
  } else if (boss.state === 'stunned') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.6;
    }
  } else if (boss.state === 'orb_windup') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.7 });
      for (let i = 0; i < 10; i++) {
        const a = toPlayer + (i / 10) * Math.PI * 2;
        addHazard(state, {
          kind: 'spirit_orb',
          x: boss.x + Math.cos(a) * 18,
          y: boss.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 126,
          vy: Math.sin(a) * 126,
          radius: 7,
          maxRadius: 7,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.22,
          telegraphDuration: 0.22,
          activeTimer: 0,
          activeDuration: 2.8,
          phase: 'telegraph',
          color: '#76e6c1',
          secondaryColor: '#e4fff7',
        });
      }
      boss.state = 'idle';
      boss.cooldownTimer = 0.85;
      boss.weakExposed = false;
    }
  }
}

function stepChoir(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.choir;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('choir', boss.phase);

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    const orbit = boss.animTime * 0.72 * tempo;
    const tx = arena.center.x + Math.cos(orbit) * 62;
    const ty = arena.center.y + Math.sin(orbit * 1.2) * 58;
    boss.x += (tx - boss.x) * Math.min(1, dt * 2.2);
    boss.y += (ty - boss.y) * Math.min(1, dt * 2.2);
    boss.facing = px >= boss.x ? 1 : -1;

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Expanding thorn formations + root traps around player
        boss.state = 'thorn_cast';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.62 / tempo);
        const count = boss.phase >= 2 ? 6 : 4;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'thorn_bloom',
            x: clamp(px + (i === 0 ? 0 : Math.cos(a) * 62), arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48),
            y: clamp(py + (i === 0 ? 0 : Math.sin(a) * 62), arena.bounds.y + 48, arena.bounds.y + arena.bounds.h - 48),
            vx: 0,
            vy: 0,
            radius: 26,
            maxRadius: 30,
            innerRadius: 0,
            angle: a,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.5 + i * 0.08,
            telegraphDuration: 0.5 + i * 0.08,
            activeTimer: 0,
            activeDuration: 1.05,
            phase: 'telegraph',
            color: '#e86f88',
            secondaryColor: '#3f8c56',
          });
        }
      } else if (cycle === 1) {
        // Flower petal projectile rings (blossom remains shielded during cast, opens during recovery)
        boss.state = 'petal_bloom';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.58 / tempo);
        boss.weakExposed = false;
      } else {
        // Rapid multi-directional whip strikes
        boss.state = 'whip_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.6 / tempo);
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        const rays = boss.phase >= 2 ? 5 : 4;
        for (let r = 0; r < rays; r++) {
          const a = baseA + (r - (rays - 1) / 2) * 0.44;
          for (let seg = 1; seg <= 4; seg++) {
            addHazard(state, {
              kind: 'root_spike',
              x: clamp(boss.x + Math.cos(a) * (32 + seg * 34), arena.bounds.x + 36, arena.bounds.x + arena.bounds.w - 36),
              y: clamp(boss.y + Math.sin(a) * (32 + seg * 34), arena.bounds.y + 36, arena.bounds.y + arena.bounds.h - 36),
              vx: 0,
              vy: 0,
              radius: 19,
              maxRadius: 21,
              innerRadius: 0,
              angle: a,
              arcSpread: Math.PI * 2,
              telegraphTimer: 0.42 + seg * 0.07,
              telegraphDuration: 0.42 + seg * 0.07,
              activeTimer: 0,
              activeDuration: 0.52,
              phase: 'telegraph',
              color: '#5ec97c',
              secondaryColor: '#e86f88',
            });
          }
        }
      }
    }
  } else if (boss.state === 'thorn_cast' || boss.state === 'whip_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_roar', intensity: 0.75 });
      if (boss.state === 'thorn_cast') {
        // Thorned Choir keeps her petals closed after thorn casts and immediately pressures with petals/whips
        boss.weakExposed = false;
        boss.state = 'idle';
        boss.cooldownTimer = 0.34 / tempo;
      } else {
        boss.state = 'recover';
        boss.stateTimer = state.bossRush.active ? 1.32 : boss.phase >= 2 ? 1.28 : 1.46;
        boss.weakExposed = true;
      }
    }
  } else if (boss.state === 'petal_bloom') {
    boss.stateTimer -= dt;
    boss.weakExposed = false;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.8 });
      const count = state.bossRush.active ? (boss.phase >= 2 ? 14 : 11) : boss.phase >= 2 ? 14 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + boss.animTime;
        addHazard(state, {
          kind: 'spirit_orb',
          x: boss.x + Math.cos(a) * 18,
          y: boss.y + Math.sin(a) * 18,
          vx: Math.cos(a) * (state.bossRush.active ? 162 : 156) * tempo,
          vy: Math.sin(a) * (state.bossRush.active ? 162 : 156) * tempo,
          radius: 7,
          maxRadius: 7,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          curveRate: i % 2 === 0 ? 0.58 : -0.58,
          telegraphTimer: 0.22,
          telegraphDuration: 0.22,
          activeTimer: 0,
          activeDuration: 2.6,
          phase: 'telegraph',
          color: '#e86f88',
          secondaryColor: '#ffd9e2',
        });
      }
      if (boss.phase >= 2) {
        // Staggered counter-rotating floral echo ring in Phase 2
        const echoCount = 8;
        for (let i = 0; i < echoCount; i++) {
          const a = (i / echoCount) * Math.PI * 2 + boss.animTime + Math.PI / echoCount;
          addHazard(state, {
            kind: 'spirit_orb',
            x: boss.x + Math.cos(a) * 18,
            y: boss.y + Math.sin(a) * 18,
            vx: Math.cos(a) * 144 * tempo,
            vy: Math.sin(a) * 144 * tempo,
            radius: 7,
            maxRadius: 7,
            innerRadius: 0,
            angle: a,
            arcSpread: 0,
            curveRate: i % 2 === 0 ? -0.52 : 0.52,
            telegraphTimer: 0.46,
            telegraphDuration: 0.46,
            activeTimer: 0,
            activeDuration: 2.5,
            phase: 'telegraph',
            color: '#f29cb0',
            secondaryColor: '#ffffff',
          });
        }
      }
      boss.state = 'recover';
      boss.stateTimer = state.bossRush.active ? 1.32 : boss.phase >= 2 ? 1.28 : 1.46;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.52 / tempo;
    }
  }
}

function stepSaint(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.saint;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('saint', boss.phase);
  const recoverTime = boss.phase >= 3 ? 1.32 : boss.phase === 2 ? 1.4 : 1.48;
  const requiredChain = 1;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.shieldActive = boss.phase >= 2 && boss.cooldownTimer > 0.2;
    const dir = normalize(px - boss.x, py - boss.y);
    if (dist(boss.x, boss.y, px, py) > 74) {
      boss.x += dir.x * 60 * tempo * dt;
      boss.y += dir.y * 60 * tempo * dt;
    }
    boss.x = clamp(boss.x, arena.bounds.x + 56, arena.bounds.x + arena.bounds.w - 56);
    boss.y = clamp(boss.y, arena.bounds.y + 56, arena.bounds.y + arena.bounds.h - 56);
    boss.facing = px >= boss.x ? 1 : -1;

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      boss.shieldActive = false;
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Restricting poison pools + curving organic spore volley
        boss.state = 'poison_cast';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.62 / tempo);
        const pools = 2 + boss.phase;
        for (let i = 0; i < pools; i++) {
          const a = (i / pools) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'poison_pool',
            x: clamp(px + (i === 0 ? 0 : Math.cos(a) * 86), arena.bounds.x + 52, arena.bounds.x + arena.bounds.w - 52),
            y: clamp(py + (i === 0 ? 0 : Math.sin(a) * 86), arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 52),
            vx: 0,
            vy: 0,
            radius: 26,
            maxRadius: 29,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.66,
            telegraphDuration: 0.66,
            activeTimer: 0,
            activeDuration: 2.35,
            phase: 'telegraph',
            color: '#6ec45e',
            secondaryColor: '#254f2a',
          });
        }
      } else if (cycle === 1) {
        // Encroaching thorn snares around player + cross-arena root whip eruptions
        boss.state = 'root_eruption';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.64 / tempo);
        const snareCount = boss.phase >= 3 ? 3 : 2;
        for (let s = 0; s < snareCount; s++) {
          const sa = (s / snareCount) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'thorn_bloom',
            x: clamp(px + Math.cos(sa) * 72, arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48),
            y: clamp(py + Math.sin(sa) * 72, arena.bounds.y + 48, arena.bounds.y + arena.bounds.h - 48),
            vx: 0,
            vy: 0,
            radius: 22,
            maxRadius: 25,
            innerRadius: 0,
            angle: sa,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.58 + s * 0.08,
            telegraphDuration: 0.58 + s * 0.08,
            activeTimer: 0,
            activeDuration: 1.0,
            phase: 'telegraph',
            color: '#9ce884',
            secondaryColor: '#2e5932',
          });
        }
        const count = 4 + boss.phase * 2;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + boss.animTime * 0.3;
          const r = 48 + (i % 2) * 58;
          addHazard(state, {
            kind: 'root_spike',
            x: clamp(arena.center.x + Math.cos(a) * r, arena.bounds.x + 42, arena.bounds.x + arena.bounds.w - 42),
            y: clamp(arena.center.y + Math.sin(a) * r, arena.bounds.y + 42, arena.bounds.y + arena.bounds.h - 42),
            vx: 0,
            vy: 0,
            radius: 20,
            maxRadius: 22,
            innerRadius: 0,
            angle: a,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.5 + (i % 3) * 0.1,
            telegraphDuration: 0.5 + (i % 3) * 0.1,
            activeTimer: 0,
            activeDuration: 0.65,
            phase: 'telegraph',
            color: '#8ce89f',
            secondaryColor: '#3f3429',
          });
        }
      } else {
        // Arena-wide bloom wave + twin opposing curving spore spirals -> opens luminous seed chest!
        boss.state = 'bloom_wave';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.66 / tempo);
      }
    }
  } else if (boss.state === 'poison_cast' || boss.state === 'root_eruption') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.85 });
      if (boss.state === 'poison_cast') {
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        const spores = 4 + boss.phase * 2;
        for (let i = 0; i < spores; i++) {
          const a = baseA + (i - (spores - 1) / 2) * 0.28;
          addHazard(state, {
            kind: 'spirit_orb',
            x: boss.x + Math.cos(a) * 20,
            y: boss.y + Math.sin(a) * 20,
            vx: Math.cos(a) * 148 * tempo,
            vy: Math.sin(a) * 148 * tempo,
            radius: 7,
            maxRadius: 7,
            innerRadius: 0,
            angle: a,
            arcSpread: 0,
            curveRate: i % 2 === 0 ? 0.56 : -0.56,
            telegraphTimer: 0.42,
            telegraphDuration: 0.42,
            activeTimer: 0,
            activeDuration: 2.5,
            phase: 'telegraph',
            color: '#9cf590',
            secondaryColor: '#ecffef',
          });
        }
      }
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.26, 0.38 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'bloom_wave') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_roar', intensity: 0.95 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.65);
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 22,
        maxRadius: 245,
        innerRadius: 10,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.42,
        telegraphDuration: 0.42,
        activeTimer: 0,
        activeDuration: 1.4,
        phase: 'telegraph',
        color: '#8ce89f',
        secondaryColor: '#ecffef',
      });
      const petals = 8 + boss.phase * 2;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + boss.animTime;
        addHazard(state, {
          kind: 'spirit_orb',
          x: boss.x + Math.cos(a) * 20,
          y: boss.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 150 * tempo,
          vy: Math.sin(a) * 150 * tempo,
          radius: 7,
          maxRadius: 7,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          curveRate: i % 2 === 0 ? 0.62 : -0.62,
          telegraphTimer: 0.44,
          telegraphDuration: 0.44,
          activeTimer: 0,
          activeDuration: 2.6,
          phase: 'telegraph',
          color: '#a4f09a',
          secondaryColor: '#ffffff',
        });
      }
      boss.comboStep = 0;
      boss.state = 'recover';
      boss.stateTimer = recoverTime + 0.08;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.5 / tempo;
    }
  }
}

// ============================================================================
// WATER PATH: 1. DROWNED KING, 2. LEVIATHAN OF GLASS, 3. NAMELESS TIDE
// ============================================================================

function stepDrownedKing(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.king;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.submerged += (0.25 - boss.submerged) * Math.min(1, dt * 3);
    const angle = boss.animTime * 0.6;
    boss.x += (arena.center.x + Math.cos(angle) * 26 - boss.x) * Math.min(1, dt * 2);
    boss.y += (arena.center.y + Math.sin(angle) * 20 - boss.y) * Math.min(1, dt * 2);

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        boss.state = 'geysers';
        boss.stateTimer = 0.85;
        for (let i = 0; i < 3; i++) {
          const ox = i === 0 ? 0 : (Math.random() - 0.5) * 95;
          const oy = i === 0 ? 0 : (Math.random() - 0.5) * 85;
          addHazard(state, {
            kind: 'geyser',
            x: clamp(px + ox, arena.bounds.x + 56, arena.bounds.x + arena.bounds.w - 56),
            y: clamp(py + oy, arena.bounds.y + 56, arena.bounds.y + arena.bounds.h - 56),
            vx: 0,
            vy: 0,
            radius: 25,
            maxRadius: 27,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.84 + i * 0.2,
            telegraphDuration: 0.84 + i * 0.2,
            activeTimer: 0,
            activeDuration: 0.42,
            phase: 'telegraph',
            color: '#6bc5e8',
            secondaryColor: '#ff6e7f',
          });
        }
      } else if (cycle === 1) {
        boss.state = 'tentacles';
        boss.stateTimer = 0.85;
        const baseA = Math.atan2(py - arena.center.y, px - arena.center.x);
        for (let i = 0; i < 3; i++) {
          const a = baseA + (i - 1) * 0.65;
          addHazard(state, {
            kind: 'tentacle',
            x: arena.center.x + Math.cos(a) * 100,
            y: arena.center.y + Math.sin(a) * 94,
            vx: 0,
            vy: 0,
            radius: 15,
            maxRadius: 50,
            innerRadius: 0,
            angle: a,
            arcSpread: 0.55,
            telegraphTimer: 0.84,
            telegraphDuration: 0.84,
            activeTimer: 0,
            activeDuration: 0.46,
            phase: 'telegraph',
            color: '#3489b5',
            secondaryColor: '#ff6e7f',
          });
        }
      } else {
        boss.state = 'rise_windup';
        boss.stateTimer = 0.5;
        state.soundQueue.push({ type: 'boss_roar', intensity: 0.85 });
      }
    }
  } else if (boss.state === 'geysers' || boss.state === 'tentacles') {
    boss.submerged += (0.78 - boss.submerged) * Math.min(1, dt * 4);
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.cooldownTimer = 0.36;
    }
  } else if (boss.state === 'rise_windup') {
    boss.submerged += (0 - boss.submerged) * Math.min(1, dt * 6);
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'exposed_rise';
      boss.stateTimer = 2.8;
      boss.weakExposed = true;
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.65);
      state.soundQueue.push({ type: 'water_eruption', intensity: 1 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 24,
        maxRadius: 210,
        innerRadius: 10,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.4,
        telegraphDuration: 0.4,
        activeTimer: 0,
        activeDuration: 1.8,
        phase: 'telegraph',
        color: '#6bc5e8',
        secondaryColor: '#e8fbff',
      });
    }
  } else if (boss.state === 'exposed_rise') {
    boss.submerged = 0;
    boss.weakExposed = true;
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.75;
    }
  }
}

function stepLeviathan(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.leviathan;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('leviathan', boss.phase);

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.telegraphLine = undefined;
    boss.submerged += (0.18 - boss.submerged) * Math.min(1, dt * 3);
    const a = boss.animTime * 0.9 * tempo;
    boss.x += (arena.center.x + Math.cos(a) * 64 - boss.x) * Math.min(1, dt * 2.4);
    boss.y += (arena.center.y + Math.sin(a * 1.4) * 58 - boss.y) * Math.min(1, dt * 2.4);
    boss.angle = Math.atan2(py - boss.y, px - boss.x);
    boss.facing = Math.cos(boss.angle) >= 0 ? 1 : -1;

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // High-speed glass serpent charge
        boss.state = 'dash_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.56 / tempo);
        const dir = normalize(px - boss.x, py - boss.y);
        boss.chargeDirX = dir.x;
        boss.chargeDirY = dir.y;
        boss.angle = Math.atan2(dir.y, dir.x);
      } else if (cycle === 1) {
        // Crystal shard fan projectiles (prism core stays closed until shards unleash)
        boss.state = 'shard_cast';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.54 / tempo);
        boss.weakExposed = false;
      } else {
        // Water columns + reflective energy pressure
        boss.state = 'flood_columns';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.6 / tempo);
        const cols = boss.phase >= 2 ? 6 : 4;
        for (let i = 0; i < cols; i++) {
          const ca = (i / cols) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'geyser',
            x: clamp(px + (i === 0 ? 0 : Math.cos(ca) * 72), arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48),
            y: clamp(py + (i === 0 ? 0 : Math.sin(ca) * 72), arena.bounds.y + 48, arena.bounds.y + arena.bounds.h - 48),
            vx: 0,
            vy: 0,
            radius: 26,
            maxRadius: 28,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.52 + i * 0.09,
            telegraphDuration: 0.52 + i * 0.09,
            activeTimer: 0,
            activeDuration: 0.5,
            phase: 'telegraph',
            color: '#9aeaff',
            secondaryColor: '#ffffff',
          });
        }
      }
    }
  } else if (boss.state === 'dash_windup') {
    boss.stateTimer -= dt;
    const progress = 1 - boss.stateTimer / 0.56;
    boss.telegraphLine = { x1: boss.x, y1: boss.y, x2: boss.x + boss.chargeDirX * 240, y2: boss.y + boss.chargeDirY * 240, progress };
    if (boss.stateTimer <= 0) {
      boss.state = 'dashing';
      boss.stateTimer = 0.66;
      boss.telegraphLine = undefined;
      state.soundQueue.push({ type: 'boss_charge', intensity: 1 });
      if (boss.phase >= 2) {
        // Trailing wake geysers along the charge path in Phase 2
        for (const step of [55, 115]) {
          addHazard(state, {
            kind: 'geyser',
            x: clamp(boss.x + boss.chargeDirX * step, arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48),
            y: clamp(boss.y + boss.chargeDirY * step, arena.bounds.y + 48, arena.bounds.y + arena.bounds.h - 48),
            vx: 0,
            vy: 0,
            radius: 24,
            maxRadius: 26,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.54,
            telegraphDuration: 0.54,
            activeTimer: 0,
            activeDuration: 0.45,
            phase: 'telegraph',
            color: '#9aeaff',
            secondaryColor: '#ffffff',
          });
        }
      }
    }
  } else if (boss.state === 'dashing') {
    boss.stateTimer -= dt;
    boss.x = clamp(boss.x + boss.chargeDirX * 355 * tempo * dt, arena.bounds.x + 48, arena.bounds.x + arena.bounds.w - 48);
    boss.y = clamp(boss.y + boss.chargeDirY * 355 * tempo * dt, arena.bounds.y + 48, arena.bounds.y + arena.bounds.h - 48);
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.85 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 20,
        maxRadius: 168,
        innerRadius: 6,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.36,
        telegraphDuration: 0.36,
        activeTimer: 0,
        activeDuration: 1.25,
        phase: 'telegraph',
        color: '#9aeaff',
        secondaryColor: '#ffffff',
      });
      boss.state = 'recover';
      boss.stateTimer = boss.phase >= 2 ? 1.42 : 1.58;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'shard_cast') {
    boss.stateTimer -= dt;
    boss.weakExposed = false;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.75 });
      const count = boss.phase >= 2 ? 11 : 7;
      const baseA = Math.atan2(py - boss.y, px - boss.x);
      for (let i = 0; i < count; i++) {
        const a = baseA + (i - (count - 1) / 2) * 0.2;
        addHazard(state, {
          kind: 'crystal_shard',
          x: boss.x + Math.cos(a) * 20,
          y: boss.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 212 * tempo,
          vy: Math.sin(a) * 212 * tempo,
          radius: 8,
          maxRadius: 8,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          curveRate: (i - (count - 1) / 2) * 0.16,
          telegraphTimer: 0.22,
          telegraphDuration: 0.22,
          activeTimer: 0,
          activeDuration: 2.2,
          phase: 'telegraph',
          color: '#b8f3ff',
          secondaryColor: '#3f95b8',
        });
      }
      boss.state = 'recover';
      boss.stateTimer = boss.phase >= 2 ? 1.28 : 1.46;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'flood_columns') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.9 });
      if (boss.phase >= 2) {
        boss.weakExposed = false;
        boss.state = 'idle';
        boss.cooldownTimer = 0.34 / tempo;
      } else {
        boss.state = 'recover';
        boss.stateTimer = 1.48;
        boss.weakExposed = true;
      }
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.52 / tempo;
    }
  }
}

function stepNamelessTide(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.tide;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('tide', boss.phase);
  const recoverTime = boss.phase >= 3 ? 1.22 : boss.phase === 2 ? 1.32 : 1.42;
  const requiredChain = 1;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.clones = undefined;
    boss.submerged += (0.22 - boss.submerged) * Math.min(1, dt * 3);
    const a = boss.animTime * 0.88 * tempo;
    boss.x += (arena.center.x + Math.cos(a) * 56 - boss.x) * Math.min(1, dt * 2.5);
    boss.y += (arena.center.y + Math.sin(a) * 50 - boss.y) * Math.min(1, dt * 2.5);

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Sweeping curving tidal walls + flanking geyser eruptions in P2+
        boss.state = 'tidal_wall';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.62 / tempo);
        const waves = boss.phase >= 3 ? 4 : 3;
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        for (let i = 0; i < waves; i++) {
          const a2 = baseA + (i - (waves - 1) / 2) * 0.44;
          addHazard(state, {
            kind: 'tidal_wall',
            x: boss.x + Math.cos(a2) * 26,
            y: boss.y + Math.sin(a2) * 26,
            vx: Math.cos(a2) * 168 * tempo,
            vy: Math.sin(a2) * 168 * tempo,
            radius: 15,
            maxRadius: 17,
            innerRadius: 0,
            angle: a2,
            arcSpread: 0.7,
            curveRate: i % 2 === 0 ? 0.25 : -0.25,
            telegraphTimer: 0.42,
            telegraphDuration: 0.42,
            activeTimer: 0,
            activeDuration: 2.1,
            phase: 'telegraph',
            color: '#4f99cc',
            secondaryColor: '#e8f8ff',
          });
        }
        if (boss.phase >= 2) {
          for (const side of [-1, 1]) {
            const perp = baseA + (Math.PI / 2) * side;
            addHazard(state, {
              kind: 'geyser',
              x: clamp(px + Math.cos(perp) * 70, arena.bounds.x + 52, arena.bounds.x + arena.bounds.w - 52),
              y: clamp(py + Math.sin(perp) * 70, arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 52),
              vx: 0,
              vy: 0,
              radius: 26,
              maxRadius: 28,
              innerRadius: 0,
              angle: 0,
              arcSpread: Math.PI * 2,
              telegraphTimer: 0.58,
              telegraphDuration: 0.58,
              activeTimer: 0,
              activeDuration: 0.5,
              phase: 'telegraph',
              color: '#7ac7f0',
              secondaryColor: '#f7d87c',
            });
          }
        }
      } else if (cycle === 1) {
        // Perimeter ethereal water clones firing curving crystal currents
        boss.state = 'water_clones';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.68 / tempo);
        const cloneCount = boss.phase >= 3 ? 5 : 4;
        boss.clones = [];
        for (let i = 0; i < cloneCount; i++) {
          const ca = (i / cloneCount) * Math.PI * 2 + boss.animTime;
          const cx = arena.center.x + Math.cos(ca) * 98;
          const cy = arena.center.y + Math.sin(ca) * 94;
          boss.clones.push({ x: cx, y: cy, alpha: 0.85, angle: Math.atan2(py - cy, px - cx) });
          addHazard(state, {
            kind: 'water_clone',
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            radius: 22,
            maxRadius: 24,
            innerRadius: 0,
            angle: Math.atan2(py - cy, px - cx),
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.58,
            telegraphDuration: 0.58,
            activeTimer: 0,
            activeDuration: 0.55,
            phase: 'telegraph',
            color: '#7ac7f0',
            secondaryColor: '#f7d87c',
          });
        }
      } else {
        // Signature Arena Flood Surge: safe island placed strictly on the dry stone ring around the central pool!
        boss.state = 'abyss_surge';
        const floodTelegraph = 1.12;
        const floodActive = 0.92;
        boss.stateTimer = floodTelegraph + floodActive + 0.02;
        const safeAngle = Math.atan2(py - arena.center.y, px - arena.center.x) + (boss.attackIndex % 2 === 0 ? 0.92 : -0.92);
        // Dry walkable ring in ARENAS.tide lies between r_inner (~52px) and r_outer (~158px x / 188px y)
        const safeX = arena.center.x + Math.cos(safeAngle) * 102;
        const safeY = arena.center.y + Math.sin(safeAngle) * 112;
        addHazard(state, {
          kind: 'flood_surge',
          x: arena.center.x,
          y: arena.center.y,
          vx: 0,
          vy: 0,
          radius: 240,
          maxRadius: 240,
          innerRadius: boss.phase >= 3 ? 48 : 54,
          angle: 0,
          arcSpread: Math.PI * 2,
          telegraphTimer: floodTelegraph,
          telegraphDuration: floodTelegraph,
          activeTimer: 0,
          activeDuration: floodActive,
          phase: 'telegraph',
          color: '#347fa8',
          secondaryColor: '#f0cf7b',
          targetX: safeX,
          targetY: safeY,
        });
        state.soundQueue.push({ type: 'boss_roar', intensity: 0.95 });
      }
    }
  } else if (boss.state === 'tidal_wall') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.9 });
      if (boss.phase >= 2) {
        addHazard(state, {
          kind: 'tide_ring',
          x: boss.x,
          y: boss.y,
          vx: 0,
          vy: 0,
          radius: 22,
          maxRadius: 235,
          innerRadius: 10,
          angle: 0,
          arcSpread: Math.PI * 2,
          telegraphTimer: 0.36,
          telegraphDuration: 0.36,
          activeTimer: 0,
          activeDuration: 1.35,
          phase: 'telegraph',
          color: '#7ac7f0',
          secondaryColor: '#f7d87c',
        });
      }
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.26, 0.38 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'water_clones') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.85 });
      const cloneList = boss.clones ?? [];
      for (let i = 0; i < cloneList.length; i++) {
        const clone = cloneList[i];
        const a = Math.atan2(py - clone.y, px - clone.x);
        addHazard(state, {
          kind: 'crystal_shard',
          x: clone.x,
          y: clone.y,
          vx: Math.cos(a) * 176 * tempo,
          vy: Math.sin(a) * 176 * tempo,
          radius: 8,
          maxRadius: 8,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          curveRate: i % 2 === 0 ? 0.28 : -0.28,
          telegraphTimer: 0.42 + i * 0.06,
          telegraphDuration: 0.42 + i * 0.06,
          activeTimer: 0,
          activeDuration: 2.2,
          phase: 'telegraph',
          color: '#7ac7f0',
          secondaryColor: '#fff5d1',
        });
      }
      boss.clones = undefined;
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.28, 0.4 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'abyss_surge') {
    boss.submerged += (0 - boss.submerged) * Math.min(1, dt * 6);
    boss.stateTimer -= dt;
    // Wait until the active flood_surge finishes receding before exposing the Abyssal Pearl
    const hasActiveFlood = state.hazards.some((h) => h.kind === 'flood_surge');
    if (boss.stateTimer <= 0 && !hasActiveFlood) {
      state.soundQueue.push({ type: 'water_eruption', intensity: 0.9 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.45);
      boss.comboStep = 0;
      boss.state = 'recover';
      boss.stateTimer = recoverTime + 0.24;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.submerged = 0;
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.5 / tempo;
    }
  }
}

// ============================================================================
// FIRE PATH: 1. ASHEN COLOSSUS, 2. CINDER ORACLE, 3. LAST FURNACE
// ============================================================================

function stepColossus(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.colossus;
  const p2 = boss.phase >= 2;
  const speedScale = p2 ? 1.24 : 1.0;
  const toPlayer = Math.atan2(py - boss.y, px - boss.x);

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.angle = angleLerp(boss.angle, toPlayer, Math.min(1, dt * 4));
    boss.facing = Math.cos(boss.angle) >= 0 ? 1 : -1;
    if (dist(boss.x, boss.y, px, py) > 68) {
      const dir = normalize(px - boss.x, py - boss.y);
      boss.x += dir.x * 58 * speedScale * dt;
      boss.y += dir.y * 58 * speedScale * dt;
    }
    boss.x = clamp(boss.x, arena.bounds.x + 60, arena.bounds.x + arena.bounds.w - 60);
    boss.y = clamp(boss.y, arena.bounds.y + 52, arena.bounds.y + arena.bounds.h - 94);

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        boss.state = 'sword_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.72 / speedScale);
        boss.angle = toPlayer;
        boss.facing = Math.cos(toPlayer) >= 0 ? 1 : -1;
        addHazard(state, {
          kind: 'sword_arc',
          x: boss.x,
          y: boss.y,
          vx: 0,
          vy: 0,
          radius: 88,
          maxRadius: 88,
          innerRadius: 18,
          angle: boss.angle,
          arcSpread: 1.0,
          telegraphTimer: boss.stateTimer,
          telegraphDuration: boss.stateTimer,
          activeTimer: 0,
          activeDuration: 0.28,
          phase: 'telegraph',
          color: '#ff7f3f',
          secondaryColor: '#ffdf7e',
        });
      } else if (cycle === 1) {
        boss.state = 'fissure_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.72 / speedScale);
        boss.angle = toPlayer;
      } else {
        boss.state = 'fire_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.68 / speedScale);
        boss.angle = toPlayer;
      }
    }
  } else if (boss.state === 'sword_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'sword_swing', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.62);
      boss.state = 'recover';
      boss.stateTimer = p2 ? 1.95 : 2.35;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'fissure_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'boss_slam', intensity: 0.95 });
      const count = p2 ? 4 : 3;
      const spreadStep = p2 ? 0.56 : 0.48;
      for (let i = 0; i < count; i++) {
        const a = boss.angle + (i - (count - 1) / 2) * spreadStep;
        for (let seg = 1; seg <= 3; seg++) {
          const d = 44 + seg * 46;
          addHazard(state, {
            kind: 'ember_fissure',
            x: clamp(boss.x + Math.cos(a) * d, arena.bounds.x + 36, arena.bounds.x + arena.bounds.w - 36),
            y: clamp(boss.y + Math.sin(a) * d, arena.bounds.y + 36, arena.bounds.y + arena.bounds.h - 36),
            vx: 0,
            vy: 0,
            radius: 19,
            maxRadius: 21,
            innerRadius: 0,
            angle: a,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.62 + seg * 0.16,
            telegraphDuration: 0.62 + seg * 0.16,
            activeTimer: 0,
            activeDuration: 0.36,
            phase: 'telegraph',
            color: '#ff6e30',
            secondaryColor: '#ffdf7e',
          });
        }
      }
      boss.state = 'idle';
      boss.cooldownTimer = p2 ? 0.55 : 0.7;
    }
  } else if (boss.state === 'fire_windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 1 });
      const count = p2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const a = boss.angle + (i - (count - 1) / 2) * 0.3;
        addHazard(state, {
          kind: 'fire_wave',
          x: boss.x + Math.cos(a) * 26,
          y: boss.y + Math.sin(a) * 26,
          vx: Math.cos(a) * (p2 ? 156 : 132),
          vy: Math.sin(a) * (p2 ? 156 : 132),
          radius: 11,
          maxRadius: 11,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.32,
          telegraphDuration: 0.32,
          activeTimer: 0,
          activeDuration: 2.3,
          phase: 'telegraph',
          color: '#ff7f3f',
          secondaryColor: '#ffce64',
        });
      }
      boss.state = 'recover';
      boss.stateTimer = p2 ? 1.9 : 2.25;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = p2 ? 0.55 : 0.72;
    }
  }
}

function stepOracle(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.oracle;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('oracle', boss.phase);

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.clones = undefined;
    const hover = boss.animTime * 0.95 * tempo;
    const tx = arena.center.x + Math.cos(hover) * 84;
    const ty = arena.center.y + Math.sin(hover * 0.8) * 56;
    boss.x += (tx - boss.x) * Math.min(1, dt * 2.4);
    boss.y += (ty - boss.y) * Math.min(1, dt * 2.4);
    boss.facing = px >= boss.x ? 1 : -1;

    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Delayed ember ring explosions
        boss.state = 'cinder_rings';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.58 / tempo);
        const count = boss.phase >= 2 ? 6 : 4;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'delayed_bomb',
            x: clamp(px + (i === 0 ? 0 : Math.cos(a) * 68), arena.bounds.x + 50, arena.bounds.x + arena.bounds.w - 50),
            y: clamp(py + (i === 0 ? 0 : Math.sin(a) * 60), arena.bounds.y + 50, arena.bounds.y + arena.bounds.h - 50),
            vx: 0,
            vy: 0,
            radius: 32,
            maxRadius: 36,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.62 + i * 0.09,
            telegraphDuration: 0.62 + i * 0.09,
            activeTimer: 0,
            activeDuration: 0.34,
            phase: 'telegraph',
            color: '#ff9642',
            secondaryColor: '#fff0b3',
          });
        }
      } else if (cycle === 1) {
        // Illusory mirror copies + fire spiral (veiled until clones fire!)
        boss.state = 'mirror_cast';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.64 / tempo);
        boss.clones = [
          { x: arena.center.x - 95, y: arena.center.y - 34, alpha: 0.72, angle: 0 },
          { x: arena.center.x + 95, y: arena.center.y - 34, alpha: 0.72, angle: Math.PI },
        ];
        boss.weakExposed = false;
      } else {
        // Sudden directional ember dash
        boss.state = 'dash_windup';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.54 / tempo);
        const dir = normalize(px - boss.x, py - boss.y);
        boss.chargeDirX = dir.x;
        boss.chargeDirY = dir.y;
      }
    }
  } else if (boss.state === 'cinder_rings') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.9 });
      // Cinder Oracle stays veiled after summoning cinder bombs and chains into mirrors/dash
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.34 / tempo;
    }
  } else if (boss.state === 'mirror_cast') {
    boss.stateTimer -= dt;
    boss.weakExposed = false;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.95 });
      const origins = [{ x: boss.x, y: boss.y }, ...(boss.clones ?? [])];
      for (const o of origins) {
        const baseA = Math.atan2(py - o.y, px - o.x);
        const bolts = boss.phase >= 2 ? 4 : 3;
        for (let i = 0; i < bolts; i++) {
          const a = baseA + (i - (bolts - 1) / 2) * 0.26;
          addHazard(state, {
            kind: 'fire_wave',
            x: o.x + Math.cos(a) * 16,
            y: o.y + Math.sin(a) * 16,
            vx: Math.cos(a) * (state.bossRush.active ? 196 : 190) * tempo,
            vy: Math.sin(a) * (state.bossRush.active ? 196 : 190) * tempo,
            radius: 9,
            maxRadius: 9,
            innerRadius: 0,
            angle: a,
            arcSpread: 0,
            telegraphTimer: 0.24,
            telegraphDuration: 0.24,
            activeTimer: 0,
            activeDuration: 2.3,
            phase: 'telegraph',
            color: '#ff9642',
            secondaryColor: '#fff0b3',
          });
        }
      }
      boss.clones = undefined;
      boss.state = 'recover';
      boss.stateTimer = state.bossRush.active ? 1.32 : boss.phase >= 2 ? 1.26 : 1.44;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'dash_windup') {
    boss.stateTimer -= dt;
    boss.telegraphLine = { x1: boss.x, y1: boss.y, x2: boss.x + boss.chargeDirX * 220, y2: boss.y + boss.chargeDirY * 220, progress: 1 - boss.stateTimer / 0.54 };
    if (boss.stateTimer <= 0) {
      boss.telegraphLine = undefined;
      boss.state = 'dashing';
      boss.stateTimer = 0.52;
      state.soundQueue.push({ type: 'boss_charge', intensity: 0.95 });
    }
  } else if (boss.state === 'dashing') {
    boss.stateTimer -= dt;
    const dashSpeed = state.bossRush.active ? 360 : 345;
    // Keep dash path inside the open sanctuary floor clear of side braziers (tiles 111 & 129)
    boss.x = clamp(boss.x + boss.chargeDirX * dashSpeed * tempo * dt, arena.bounds.x + 132, arena.bounds.x + arena.bounds.w - 132);
    boss.y = clamp(boss.y + boss.chargeDirY * dashSpeed * tempo * dt, arena.bounds.y + 56, arena.bounds.y + arena.bounds.h - 56);
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 0.85 });
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 18,
        maxRadius: 155,
        innerRadius: 6,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.28,
        telegraphDuration: 0.28,
        activeTimer: 0,
        activeDuration: 0.95,
        phase: 'telegraph',
        color: '#ff9642',
        secondaryColor: '#fff0b3',
      });
      if (boss.phase >= 2) {
        for (const ox of [-56, 56]) {
          addHazard(state, {
            kind: 'delayed_bomb',
            x: clamp(px + ox, arena.bounds.x + 50, arena.bounds.x + arena.bounds.w - 50),
            y: clamp(py, arena.bounds.y + 50, arena.bounds.y + arena.bounds.h - 50),
            vx: 0,
            vy: 0,
            radius: 30,
            maxRadius: 34,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.64,
            telegraphDuration: 0.64,
            activeTimer: 0,
            activeDuration: 0.34,
            phase: 'telegraph',
            color: '#ff9642',
            secondaryColor: '#fff0b3',
          });
        }
      }
      boss.state = 'recover';
      boss.stateTimer = state.bossRush.active ? 1.34 : boss.phase >= 2 ? 1.3 : 1.48;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.52 / tempo;
    }
  }
}

function stepFurnace(state: GameState, boss: BossEntity, dt: number): void {
  const px = state.player.x;
  const py = state.player.y;
  const arena = ARENAS.furnace;
  const tempo = BossDifficultyManager.getPhaseTempoMultiplier('furnace', boss.phase);
  const recoverTime = boss.phase >= 3 ? 1.36 : boss.phase === 2 ? 1.44 : 1.52;
  const requiredChain = 1;

  if (boss.state === 'idle') {
    const desiredX = clamp(px, arena.center.x - 115, arena.center.x + 115);
    boss.x += (desiredX - boss.x) * Math.min(1, dt * 1.35 * tempo);
    boss.y += (arena.center.y - 36 - boss.y) * Math.min(1, dt * 1.3);
  }
  boss.leftArm.homeX = boss.x - 52;
  boss.leftArm.homeY = boss.y + 6;
  boss.rightArm.homeX = boss.x + 52;
  boss.rightArm.homeY = boss.y + 6;

  if (boss.state === 'idle') {
    boss.weakExposed = false;
    boss.leftArm.x += (boss.leftArm.homeX - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.leftArm.homeY - boss.leftArm.y) * Math.min(1, dt * 5);
    boss.rightArm.x += (boss.rightArm.homeX - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.rightArm.homeY - boss.rightArm.y) * Math.min(1, dt * 5);
    boss.cooldownTimer -= dt;
    if (boss.cooldownTimer <= 0) {
      const cycle = boss.attackIndex++ % 3;
      if (cycle === 0) {
        // Anchored sweeping heat beams: Furnace stays rooted at the beam origin for windup + active channel
        boss.state = 'heat_beam_windup';
        const beamTelegraph = 0.88;
        const beamActive = 0.6;
        boss.stateTimer = beamTelegraph;
        const baseA = Math.atan2(py - boss.y, px - boss.x);
        const beams = boss.phase >= 3 ? 3 : 2;
        const sweepDir = boss.attackIndex % 2 === 0 ? 1 : -1;
        const sweepRate = sweepDir * (0.15 + boss.phase * 0.03);
        for (let i = 0; i < beams; i++) {
          const offset = beams === 2 ? (i === 0 ? -0.58 : 0.58) : (i - 1) * 0.88;
          const a = baseA + offset;
          addHazard(state, {
            kind: 'heat_beam',
            x: boss.x,
            y: boss.y,
            vx: 0,
            vy: 0,
            radius: 230,
            maxRadius: 230,
            innerRadius: 24,
            angle: a,
            arcSpread: 0.082,
            sweepRate,
            telegraphTimer: beamTelegraph,
            telegraphDuration: beamTelegraph,
            activeTimer: 0,
            activeDuration: beamActive,
            phase: 'telegraph',
            color: '#ff6624',
            secondaryColor: '#fff2b3',
          });
        }
        if (boss.phase >= 3) {
          const offsetSide = boss.attackIndex % 2 === 0 ? 84 : -84;
          addHazard(state, {
            kind: 'lava_pool',
            x: clamp(px + offsetSide, arena.bounds.x + 56, arena.bounds.x + arena.bounds.w - 56),
            y: clamp(py, arena.bounds.y + 54, arena.bounds.y + arena.bounds.h - 54),
            vx: 0,
            vy: 0,
            radius: 26,
            maxRadius: 29,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.82,
            telegraphDuration: 0.82,
            activeTimer: 0,
            activeDuration: 2.2,
            phase: 'telegraph',
            color: '#ff521c',
            secondaryColor: '#ffda75',
          });
        }
      } else if (cycle === 1) {
        // Delayed volcanic bombs + persistent molten lava pools
        boss.state = 'lava_forge';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.68 / tempo);
        const bombs = 1 + Math.min(2, boss.phase);
        for (let i = 0; i < bombs; i++) {
          const a = (i / bombs) * Math.PI * 2 + boss.animTime;
          addHazard(state, {
            kind: 'delayed_bomb',
            x: clamp(px + (i === 0 ? 0 : Math.cos(a) * 86), arena.bounds.x + 54, arena.bounds.x + arena.bounds.w - 54),
            y: clamp(py + (i === 0 ? 0 : Math.sin(a) * 74), arena.bounds.y + 54, arena.bounds.y + arena.bounds.h - 54),
            vx: 0,
            vy: 0,
            radius: 31,
            maxRadius: 33,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.92 + i * 0.12,
            telegraphDuration: 0.92 + i * 0.12,
            activeTimer: 0,
            activeDuration: 0.34,
            phase: 'telegraph',
            color: '#ff6e26',
            secondaryColor: '#fff2b3',
          });
        }
        const pools = boss.phase >= 3 ? 2 : 1;
        for (let i = 0; i < pools; i++) {
          const a = (i / pools) * Math.PI * 2 + boss.animTime + 0.8;
          addHazard(state, {
            kind: 'lava_pool',
            x: clamp(arena.center.x + Math.cos(a) * 98, arena.bounds.x + 56, arena.bounds.x + arena.bounds.w - 56),
            y: clamp(arena.center.y + 24 + Math.sin(a) * 66, arena.bounds.y + 54, arena.bounds.y + arena.bounds.h - 54),
            vx: 0,
            vy: 0,
            radius: 26,
            maxRadius: 29,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.7,
            telegraphDuration: 0.7,
            activeTimer: 0,
            activeDuration: 2.35,
            phase: 'telegraph',
            color: '#ff521c',
            secondaryColor: '#ffda75',
          });
        }
      } else {
        // Massive primordial furnace nova + delayed volcanic bombs + ember fan -> grate opens!
        boss.state = 'furnace_nova';
        boss.stateTimer = BossDifficultyManager.clampFairTelegraph(0.72 / tempo);
      }
    }
  } else if (boss.state === 'heat_beam_windup') {
    boss.stateTimer -= dt;
    boss.leftArm.x += (boss.leftArm.homeX - 10 - boss.leftArm.x) * Math.min(1, dt * 6);
    boss.rightArm.x += (boss.rightArm.homeX + 10 - boss.rightArm.x) * Math.min(1, dt * 6);
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.65);
      boss.state = 'heat_beam_active';
      boss.stateTimer = 0.62;
    }
  } else if (boss.state === 'heat_beam_active') {
    boss.stateTimer -= dt;
    // Stay rooted at the beam origin until all active heat beams finish channeling
    const hasActiveBeam = state.hazards.some((h) => h.kind === 'heat_beam');
    if (boss.stateTimer <= 0 && !hasActiveBeam) {
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.32, 0.44 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'lava_forge') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      state.soundQueue.push({ type: 'fire_whoosh', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.55);
      const baseA = Math.atan2(py - boss.y, px - boss.x);
      const embers = boss.phase >= 3 ? 4 : 3;
      for (let i = 0; i < embers; i++) {
        const a = baseA + (i - (embers - 1) / 2) * 0.26;
        addHazard(state, {
          kind: 'fire_wave',
          x: boss.x + Math.cos(a) * 26,
          y: boss.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 162 * tempo,
          vy: Math.sin(a) * 162 * tempo,
          radius: 9,
          maxRadius: 9,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.5,
          telegraphDuration: 0.5,
          activeTimer: 0,
          activeDuration: 2.2,
          phase: 'telegraph',
          color: '#ff6624',
          secondaryColor: '#ffe082',
        });
      }
      boss.comboStep = (boss.comboStep ?? 0) + 1;
      if (boss.comboStep > requiredChain) {
        boss.comboStep = 0;
        boss.state = 'recover';
        boss.stateTimer = recoverTime;
        boss.weakExposed = true;
      } else {
        boss.state = 'idle';
        boss.cooldownTimer = Math.max(0.3, 0.42 / tempo);
        boss.weakExposed = false;
      }
    }
  } else if (boss.state === 'furnace_nova') {
    boss.stateTimer -= dt;
    boss.leftArm.x += (boss.leftArm.homeX - boss.leftArm.x) * Math.min(1, dt * 5);
    boss.leftArm.y += (boss.y - 34 - boss.leftArm.y) * Math.min(1, dt * 6);
    boss.rightArm.x += (boss.rightArm.homeX - boss.rightArm.x) * Math.min(1, dt * 5);
    boss.rightArm.y += (boss.y - 34 - boss.rightArm.y) * Math.min(1, dt * 6);
    if (boss.stateTimer <= 0) {
      boss.leftArm.y = boss.y + 28;
      boss.rightArm.y = boss.y + 28;
      state.soundQueue.push({ type: 'boss_slam', intensity: 1 });
      state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.85);
      addHazard(state, {
        kind: 'tide_ring',
        x: boss.x,
        y: boss.y,
        vx: 0,
        vy: 0,
        radius: 28,
        maxRadius: 265,
        innerRadius: 12,
        angle: 0,
        arcSpread: Math.PI * 2,
        telegraphTimer: 0.36,
        telegraphDuration: 0.36,
        activeTimer: 0,
        activeDuration: 1.48,
        phase: 'telegraph',
        color: '#ff6e26',
        secondaryColor: '#fff2b3',
      });
      if (boss.phase >= 2) {
        for (const ox of [-68, 68]) {
          addHazard(state, {
            kind: 'delayed_bomb',
            x: clamp(px + ox, arena.bounds.x + 54, arena.bounds.x + arena.bounds.w - 54),
            y: clamp(py, arena.bounds.y + 54, arena.bounds.y + arena.bounds.h - 54),
            vx: 0,
            vy: 0,
            radius: 32,
            maxRadius: 34,
            innerRadius: 0,
            angle: 0,
            arcSpread: Math.PI * 2,
            telegraphTimer: 0.92,
            telegraphDuration: 0.92,
            activeTimer: 0,
            activeDuration: 0.34,
            phase: 'telegraph',
            color: '#ff6624',
            secondaryColor: '#fff2b3',
          });
        }
      }
      const count = 4 + boss.phase * 2;
      const baseA = Math.atan2(py - boss.y, px - boss.x);
      for (let i = 0; i < count; i++) {
        const a = baseA + (i - (count - 1) / 2) * 0.26;
        addHazard(state, {
          kind: 'fire_wave',
          x: boss.x + Math.cos(a) * 28,
          y: boss.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 162 * tempo,
          vy: Math.sin(a) * 162 * tempo,
          radius: 9,
          maxRadius: 9,
          innerRadius: 0,
          angle: a,
          arcSpread: 0,
          telegraphTimer: 0.54,
          telegraphDuration: 0.54,
          activeTimer: 0,
          activeDuration: 2.3,
          phase: 'telegraph',
          color: '#ff6624',
          secondaryColor: '#ffe082',
        });
      }
      boss.comboStep = 0;
      boss.state = 'recover';
      boss.stateTimer = recoverTime + 0.1;
      boss.weakExposed = true;
    }
  } else if (boss.state === 'recover') {
    boss.stateTimer -= dt;
    boss.weakExposed = true;
    boss.leftArm.x += (boss.leftArm.homeX - 14 - boss.leftArm.x) * Math.min(1, dt * 3.5);
    boss.leftArm.y += (boss.leftArm.homeY + 12 - boss.leftArm.y) * Math.min(1, dt * 3.5);
    boss.rightArm.x += (boss.rightArm.homeX + 14 - boss.rightArm.x) * Math.min(1, dt * 3.5);
    boss.rightArm.y += (boss.rightArm.homeY + 12 - boss.rightArm.y) * Math.min(1, dt * 3.5);
    if (boss.stateTimer <= 0) {
      boss.weakExposed = false;
      boss.state = 'idle';
      boss.cooldownTimer = 0.48 / tempo;
    }
  }
}
