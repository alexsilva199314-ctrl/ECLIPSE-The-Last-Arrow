import { normalize, segmentCircleIntersect } from './math';
import type { BossEntity, BossId, Vec2 } from './types';

export type WeakPointMotif =
  | 'vault_crystal'
  | 'mineral_heart'
  | 'world_core'
  | 'antler_sigil'
  | 'spirit_blossom'
  | 'sacred_seed'
  | 'coral_heart'
  | 'prism_organ'
  | 'abyssal_pearl'
  | 'sun_fissure'
  | 'memory_flame'
  | 'hearth_core';

export interface WeakPointSpec {
  id: BossId;
  motif: WeakPointMotif;
  /** Exact local (x, y) offset matching the pixel art sprite's anatomical weak spot. */
  offset: Vec2;
  /** Collision radius around the exact anatomical weak spot. */
  radius: number;
  /** True when the boss's physical armor/body only exposes the weak point on one side. */
  directional: boolean;
  /**
   * How the open direction is determined when `directional === true`:
   * - 'south': boss faces south with chest/ribcage/furnace opening downward (+Y = Math.PI / 2)
   * - 'facing_x': boss flips horizontally (`boss.facing`), opening along its facing side (0 or Math.PI)
   * - 'none': 360-degree omni-directional weak point
   */
  openAngleMode: 'south' | 'facing_x' | 'none';
  /** Half-angle of the valid approach cone in radians (only used when `directional === true`). */
  halfArcRad: number;
  /** Whether horizontal offset flips with `boss.facing` (e.g. Stag forehead rune). */
  flipXWithFacing?: boolean;
  /** Vertical rise factor applied as `- (1 - boss.submerged) * riseFactor` (e.g. Drowned King). */
  submergedRiseFactor?: number;
  /** Primary inner glow hex color. */
  coreColor: string;
  /** Soft outer halo RGB triplet for canvas rgba() gradients. */
  glowRgb: [number, number, number];
  /** Accent particle hex color for subtle vulnerability attention motes. */
  particleColor: string;
  /** Secondary elemental burst color on weak-point impact. */
  impactColor: string;
}

/**
 * Single source of truth for all 12 Elemental Guardians' weak points.
 * Both the pixel-art weak-point overlay AND arrow hitbox/direction checks read exclusively from here.
 */
export const WEAK_POINT_SPECS: Record<BossId, WeakPointSpec> = {
  // === EARTH PATH ===
  guardian: {
    id: 'guardian',
    motif: 'vault_crystal',
    offset: { x: 0, y: 10 },
    radius: 12,
    directional: true,
    openAngleMode: 'south',
    halfArcRad: Math.PI * 0.48,
    coreColor: '#fff2bd',
    glowRgb: [230, 195, 115],
    particleColor: '#f5d77f',
    impactColor: '#62e0f5',
  },
  matriarch: {
    id: 'matriarch',
    motif: 'mineral_heart',
    offset: { x: 0, y: 3 },
    radius: 12,
    directional: true,
    openAngleMode: 'south',
    halfArcRad: Math.PI * 0.48,
    coreColor: '#fff6cc',
    glowRgb: [255, 210, 102],
    particleColor: '#ffd86b',
    impactColor: '#e6b13c',
  },
  worldroot: {
    id: 'worldroot',
    motif: 'world_core',
    offset: { x: 0, y: 1 },
    radius: 14,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#ffe89e',
    glowRgb: [130, 232, 195],
    particleColor: '#a6f5d4',
    impactColor: '#76e6c1',
  },

  // === NATURE PATH ===
  stag: {
    id: 'stag',
    motif: 'antler_sigil',
    offset: { x: 12, y: -20 },
    radius: 11,
    directional: true,
    openAngleMode: 'facing_x',
    halfArcRad: Math.PI * 0.5,
    flipXWithFacing: true,
    coreColor: '#e8fff5',
    glowRgb: [118, 230, 193],
    particleColor: '#8df0cc',
    impactColor: '#76e6c1',
  },
  choir: {
    id: 'choir',
    motif: 'spirit_blossom',
    offset: { x: 0, y: -1 },
    radius: 12,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#fff5c2',
    glowRgb: [138, 235, 198],
    particleColor: '#f0b8e2',
    impactColor: '#76e6c1',
  },
  saint: {
    id: 'saint',
    motif: 'sacred_seed',
    offset: { x: 0, y: -1 },
    radius: 13,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#fff7d1',
    glowRgb: [148, 255, 212],
    particleColor: '#b3ffe0',
    impactColor: '#76e6c1',
  },

  // === WATER PATH ===
  king: {
    id: 'king',
    motif: 'coral_heart',
    offset: { x: 0, y: -2 },
    radius: 12,
    directional: true,
    openAngleMode: 'south',
    halfArcRad: Math.PI * 0.48,
    submergedRiseFactor: 28 * 0.68,
    coreColor: '#ffd4dc',
    glowRgb: [255, 108, 128],
    particleColor: '#ff8da0',
    impactColor: '#ff526f',
  },
  leviathan: {
    id: 'leviathan',
    motif: 'prism_organ',
    offset: { x: 0, y: 0 },
    radius: 12,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#fff0bd',
    glowRgb: [152, 238, 255],
    particleColor: '#b8f3ff',
    impactColor: '#6bc5e8',
  },
  tide: {
    id: 'tide',
    motif: 'abyssal_pearl',
    offset: { x: 0, y: -6 },
    radius: 11,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#fff4c2',
    glowRgb: [255, 224, 130],
    particleColor: '#ffe48a',
    impactColor: '#6bc5e8',
  },

  // === FIRE PATH ===
  colossus: {
    id: 'colossus',
    motif: 'sun_fissure',
    offset: { x: 0, y: 2 },
    radius: 12,
    directional: true,
    openAngleMode: 'south',
    halfArcRad: Math.PI * 0.48,
    coreColor: '#fff4bf',
    glowRgb: [255, 146, 56],
    particleColor: '#ffba59',
    impactColor: '#ff702e',
  },
  oracle: {
    id: 'oracle',
    motif: 'memory_flame',
    offset: { x: 0, y: -35 },
    radius: 11,
    directional: false,
    openAngleMode: 'none',
    halfArcRad: Math.PI,
    coreColor: '#fff7cc',
    glowRgb: [255, 194, 96],
    particleColor: '#ffd078',
    impactColor: '#ff8a42',
  },
  furnace: {
    id: 'furnace',
    motif: 'hearth_core',
    offset: { x: 0, y: 0 },
    radius: 14,
    directional: true,
    openAngleMode: 'south',
    halfArcRad: Math.PI * 0.48,
    coreColor: '#fff8d4',
    glowRgb: [255, 132, 48],
    particleColor: '#ffc252',
    impactColor: '#ff511c',
  },
};

export interface BossWeakPointWorld {
  x: number;
  y: number;
  radius: number;
  directional: boolean;
  openAngle: number;
  halfArcRad: number;
  spec: WeakPointSpec;
}

/**
 * Computes the exact world-space weak point position, hit radius, and open shooting direction.
 * Used identically by collision detection, ambient particles, and visual rendering.
 */
export function resolveBossWeakPointWorld(boss: BossEntity): BossWeakPointWorld {
  const spec = WEAK_POINT_SPECS[boss.id];
  const facingSign = boss.facing >= 0 ? 1 : -1;
  const localX = spec.flipXWithFacing ? spec.offset.x * facingSign : spec.offset.x;
  const riseOffset = spec.submergedRiseFactor ? (1 - boss.submerged) * spec.submergedRiseFactor : 0;
  const localY = spec.offset.y - riseOffset;

  let openAngle = Math.PI / 2;
  if (spec.openAngleMode === 'facing_x') {
    openAngle = facingSign >= 0 ? 0 : Math.PI;
  }

  return {
    x: boss.x + localX,
    y: boss.y + localY,
    radius: spec.radius,
    directional: spec.directional,
    openAngle,
    halfArcRad: spec.halfArcRad,
    spec,
  };
}

/**
 * Validates whether an arrow traveling from (arrowOriginX, arrowOriginY) to (hitX, hitY)
 * approaches the weak point from an open, unarmored direction.
 * Always returns true for omni-directional bosses.
 */
export function isArrowHitValidForWeakPoint(
  boss: BossEntity,
  arrowOriginX: number,
  arrowOriginY: number,
  hitX: number,
  hitY: number
): boolean {
  const weak = resolveBossWeakPointWorld(boss);
  if (!weak.directional) {
    return true;
  }

  // Vector pointing from the impact point back toward where the arrow came from
  const approach = normalize(arrowOriginX - hitX, arrowOriginY - hitY);
  if (approach.x === 0 && approach.y === 0) {
    return true;
  }

  const openDirX = Math.cos(weak.openAngle);
  const openDirY = Math.sin(weak.openAngle);
  const dot = approach.x * openDirX + approach.y * openDirY;
  return dot >= Math.cos(weak.halfArcRad);
}

/**
 * Determines whether a flying arrow is currently aligned to travel straight into
 * the boss's exposed weak point from a valid open direction.
 * Prevents a boss's larger outer body radius from prematurely deflecting arrows
 * that are aimed directly into an open chest/ribcage/aperture weak point.
 */
export function isArrowEnRouteToOpenWeakPoint(
  boss: BossEntity,
  fromX: number,
  fromY: number,
  vx: number,
  vy: number,
  hitPadding = 5
): boolean {
  if (!boss.weakExposed || boss.shieldActive) {
    return false;
  }
  const dir = normalize(vx, vy);
  if (dir.x === 0 && dir.y === 0) {
    return false;
  }

  const weak = resolveBossWeakPointWorld(boss);
  const offsetDist = Math.hypot(weak.x - boss.x, weak.y - boss.y);
  const lookAhead = Math.max(boss.radius * 2.8, offsetDist + boss.radius + weak.radius + 18);
  const rayEndX = fromX + dir.x * lookAhead;
  const rayEndY = fromY + dir.y * lookAhead;

  const projected = segmentCircleIntersect(
    fromX,
    fromY,
    rayEndX,
    rayEndY,
    weak.x,
    weak.y,
    weak.radius + hitPadding
  );
  if (!projected.hit) {
    return false;
  }

  return isArrowHitValidForWeakPoint(boss, fromX, fromY, projected.x, projected.y);
}

/**
 * Renders an integrated, organic weak-point highlight directly over the exposed anatomical spot.
 * Avoids giant floating UI symbols or tutorial arrows; instead uses subtle pulsing illumination,
 * bespoke motif glints, and (only for directional bosses) a soft aperture light fan showing
 * which side is open to an arrow strike.
 */
export function drawBossWeakPointOverlay(
  ctx: CanvasRenderingContext2D,
  boss: BossEntity,
  camX: number,
  camY: number,
  time: number
): void {
  if (boss.defeated || boss.dying || boss.shieldActive || boss.weakExposeAmount <= 0.06) {
    return;
  }

  const weak = resolveBossWeakPointWorld(boss);
  const sx = Math.round(weak.x - camX);
  const sy = Math.round(weak.y - camY);
  const expose = boss.weakExposeAmount;
  const [r, g, b] = weak.spec.glowRgb;
  const pulse = 0.84 + 0.16 * Math.sin(time * 8.5);
  const fastPulse = 0.78 + 0.22 * Math.sin(time * 13.5);

  ctx.save();

  // 1. Directional aperture light fan — ONLY rendered for directional bosses!
  // Looks like natural light pouring out of the open armor/rib/vault gap along the valid shot angle.
  if (weak.directional) {
    const fanLen = (24 + 5 * Math.sin(time * 6.5)) * expose;
    const spread = Math.min(0.68, weak.halfArcRad * 0.44);
    const cosA = Math.cos(weak.openAngle);
    const sinA = Math.sin(weak.openAngle);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const fanGrad = ctx.createRadialGradient(sx, sy, 2, sx + cosA * fanLen * 0.42, sy + sinA * fanLen * 0.42, fanLen);
    fanGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.44 * expose * pulse).toFixed(3)})`);
    fanGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(0.18 * expose * pulse).toFixed(3)})`);
    fanGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.fillStyle = fanGrad;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, fanLen, weak.openAngle - spread, weak.openAngle + spread);
    ctx.closePath();
    ctx.fill();

    // Two subtle golden-tinted focal arc filaments along the open aperture edge
    ctx.strokeStyle = `rgba(255, 242, 194, ${(0.46 * expose * fastPulse).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    const innerArcR = weak.radius * 0.92 + Math.sin(time * 9) * 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, innerArcR, weak.openAngle - spread * 0.85, weak.openAngle + spread * 0.85);
    ctx.stroke();

    // Subtle converging pinpoint light motes drifting along the open shooting axis
    for (let i = 0; i < 3; i++) {
      const cycle = (time * 1.35 + i * 0.33) % 1;
      const distOut = (1 - cycle) * (fanLen * 0.92) + 4;
      const lateral = Math.sin(time * 4.5 + i * 2.1) * 3.5 * (1 - cycle);
      const px0 = sx + cosA * distOut - sinA * lateral;
      const py0 = sy + sinA * distOut + cosA * lateral;
      const alpha = Math.sin(cycle * Math.PI) * 0.85 * expose;
      ctx.fillStyle = `rgba(255, 246, 212, ${alpha.toFixed(3)})`;
      ctx.fillRect(Math.round(px0), Math.round(py0), 2, 2);
    }

    ctx.restore();
  }

  // 2. Integrated pulsing focus resonance tight around the exact weak-point coordinates
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft localized core bloom (kept translucent so underlying 16-bit pixel art stays crisp)
  const haloR = (weak.radius + 4) * (0.92 + 0.1 * pulse) * expose;
  const haloGrad = ctx.createRadialGradient(sx, sy, 1, sx, sy, Math.max(2, haloR));
  haloGrad.addColorStop(0, `rgba(255, 250, 224, ${(0.22 * expose * fastPulse).toFixed(3)})`);
  haloGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(0.14 * expose * pulse).toFixed(3)})`);
  haloGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Bespoke per-motif micro-ornament right on the anatomical core (subtle, crisp 1px pixel aesthetic)
  const ringR = weak.radius * (0.78 + 0.14 * Math.sin(time * 7.5)) * expose;
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.52 * expose * pulse).toFixed(3)})`;
  ctx.lineWidth = 1;

  switch (weak.spec.motif) {
    case 'vault_crystal':
    case 'mineral_heart': {
      // Subtle faceted diamond glint echoing stone-vault crystal
      const d = ringR * 0.92;
      ctx.beginPath();
      ctx.moveTo(sx, sy - d);
      ctx.lineTo(sx + d * 0.78, sy);
      ctx.lineTo(sx, sy + d);
      ctx.lineTo(sx - d * 0.78, sy);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'antler_sigil': {
      // Crisp emerald-gold eclipse sigil cross-glint on the stag's brow
      const d = ringR * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, d * 0.65, 0, Math.PI * 2);
      ctx.moveTo(sx - d, sy);
      ctx.lineTo(sx + d, sy);
      ctx.moveTo(sx, sy - d);
      ctx.lineTo(sx, sy + d);
      ctx.stroke();
      break;
    }
    case 'spirit_blossom':
    case 'sacred_seed': {
      // Organic breathing 4-petal luminescence around the exposed floral/seed core
      for (let i = 0; i < 4; i++) {
        const a = time * 1.4 + (i * Math.PI) / 2;
        const px0 = sx + Math.cos(a) * ringR * 0.85;
        const py0 = sy + Math.sin(a) * ringR * 0.85;
        ctx.fillStyle = `rgba(255, 248, 214, ${(0.72 * expose).toFixed(3)})`;
        ctx.fillRect(Math.round(px0 - 1), Math.round(py0 - 1), 2, 2);
      }
      ctx.beginPath();
      ctx.arc(sx, sy, ringR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'coral_heart': {
      // Double-thump heartbeat ripple radiating from the skeletal ribcage
      const beatCycle = (time * 1.65) % 1;
      const beatR = 4 + beatCycle * (weak.radius + 4);
      ctx.strokeStyle = `rgba(255, 166, 182, ${((1 - beatCycle) * 0.62 * expose).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, beatR, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'prism_organ': {
      // Rotating crystalline refraction sparks inside the glass thorax
      for (let i = 0; i < 4; i++) {
        const a = -time * 1.8 + (i * Math.PI) / 2;
        const lx = Math.cos(a) * (ringR + 2);
        const ly = Math.sin(a) * (ringR + 2);
        ctx.beginPath();
        ctx.moveTo(sx + lx * 0.45, sy + ly * 0.45);
        ctx.lineTo(sx + lx, sy + ly);
        ctx.stroke();
      }
      break;
    }
    case 'abyssal_pearl':
    case 'world_core': {
      // Calm concentric golden-water/earth ripples (360° open)
      const wave = (time * 1.1) % 1;
      ctx.strokeStyle = `rgba(255, 240, 178, ${((1 - wave) * 0.56 * expose).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + wave * (weak.radius + 5), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'sun_fissure':
    case 'hearth_core':
    case 'memory_flame': {
      // Shimmering molten corona flickers around the blazing core
      const flicker = 0.8 + 0.2 * Math.sin(time * 17);
      ctx.strokeStyle = `rgba(255, 224, 138, ${(0.55 * expose * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, ringR * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      // Rising heat spark right above the exposed flame
      const sySpark = sy - 3 - ((time * 22) % 10);
      ctx.fillStyle = `rgba(255, 244, 196, ${(0.78 * expose).toFixed(3)})`;
      ctx.fillRect(Math.round(sx + Math.sin(time * 11) * 2.5), Math.round(sySpark), 2, 2);
      break;
    }
  }

  // Crisp bright center highlight dot so the exact aiming sweet-spot is unmistakable
  ctx.fillStyle = weak.spec.coreColor;
  ctx.globalAlpha = 0.72 * expose * fastPulse;
  ctx.fillRect(sx - 1, sy - 1, 2, 2);

  ctx.restore();
  ctx.restore();
}
