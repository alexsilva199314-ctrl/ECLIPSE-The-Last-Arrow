import { clamp, dist, normalize } from './math';
import { ALL_BOSS_IDS } from './progression/ElementalProgressionManager';
import type { GameState, Vec2 } from './types';
import { SANCTUARY_CENTER, THRONE_POS, TILE_SIZE } from './world';

/**
 * Duration (in seconds) of the gradual color-loss sequence after the 12th guardian falls.
 * Tuned to 38 seconds (within the 30–45s poetic pacing window).
 */
export const WORLD_COLOR_DRAIN_DURATION = 38;

/**
 * World-space bounds of the Ancient Throne Sanctum that remains 100% vibrant & colored
 * even as the rest of the dying world drains to cold ash and grey.
 */
export const THRONE_COLOR_SANCTUM_RECT = {
  x: 149 * TILE_SIZE,
  y: 55 * TILE_SIZE,
  w: 28 * TILE_SIZE,
  h: 26 * TILE_SIZE,
};

/**
 * Smooth spatial blend factor (0 = dying grey world, 1 = vibrant golden Throne Room)
 * evaluated at a world coordinate. The transition begins gently on the grand ascent stairs
 * (`y = 85..79`) and reaches full color inside the Ancient Throne Sanctum.
 */
export function computeThroneColorImmunity(worldX: number, worldY: number): number {
  const rx0 = THRONE_COLOR_SANCTUM_RECT.x;
  const rx1 = rx0 + THRONE_COLOR_SANCTUM_RECT.w;
  const ry0 = THRONE_COLOR_SANCTUM_RECT.y;
  const ry1 = ry0 + THRONE_COLOR_SANCTUM_RECT.h;

  // Inside the Throne Room proper -> 100% vibrant color
  if (worldX >= rx0 && worldX <= rx1 && worldY >= ry0 && worldY <= ry1) {
    return 1;
  }

  // Smooth fade along the grand ascent stairs just south of the Throne Sanctum (tx 159..167, ty 80..86)
  const dx = worldX < rx0 ? rx0 - worldX : worldX > rx1 ? worldX - rx1 : 0;
  const dy = worldY < ry0 ? ry0 - worldY : worldY > ry1 ? worldY - ry1 : 0;
  const edgeDist = Math.hypot(dx, dy);
  const feather = 72; // ~4.5 tiles of atmospheric golden transition
  if (edgeDist >= feather) return 0;
  const t = 1 - edgeDist / feather;
  return t * t * (3 - 2 * t);
}

/**
 * Computes effective world desaturation (0 = full vivid colors, 1 = maximum ash-grey drain)
 * for any world coordinate given defeated guardian count and post-12 drain progress.
 */
export function computeWorldDesaturationAt(
  worldX: number,
  worldY: number,
  defeatedCount: number,
  drainProgress: number
): number {
  // Subtle progressive draining across the journey (0 -> 0.16 before the 12th boss falls)
  const preFinalDrain = clamp(defeatedCount / ALL_BOSS_IDS.length, 0, 1) * 0.16;
  // Smooth ease-in-out curve for the 38-second final color loss
  const p = clamp(drainProgress, 0, 1);
  const eased = p * p * (3 - 2 * p);
  const baseDrain =
    defeatedCount >= ALL_BOSS_IDS.length
      ? 0.16 + eased * 0.78 // ramps from 0.16 -> 0.94 cold desolate grey
      : preFinalDrain;

  const throneImmunity = computeThroneColorImmunity(worldX, worldY);
  return clamp(baseDrain * (1 - throneImmunity), 0, 0.94);
}

/**
 * Computes canvas CSS filter parameters for the world layer at a given desaturation [0..1].
 * Fast, hardware-composited, zero per-pixel JS loops.
 */
export function getWorldDrainFilterParams(desaturation: number): {
  saturate: number;
  brightness: number;
  contrast: number;
  coldVeilAlpha: number;
} {
  const d = clamp(desaturation, 0, 1);
  return {
    saturate: Number((1 - d * 0.92).toFixed(3)),
    brightness: Number((1 - d * 0.16).toFixed(3)),
    contrast: Number((1 + d * 0.06).toFixed(3)),
    coldVeilAlpha: Number((d * 0.24).toFixed(3)),
  };
}

// ============================================================================
// DIEGETIC GUIDING GOLDEN LIGHT (leads player along real walkable paths to Throne)
// ============================================================================

const T = TILE_SIZE;

/**
 * Walkable spine waypoints leading from Your Tomb through the newly opened
 * northeast Throne Gate across the eastern viaduct into the Ancient Throne Room.
 */
export const THRONE_SPINE_WAYPOINTS: readonly Vec2[] = [
  { x: 120 * T, y: 105 * T }, // 0: Your Tomb center
  { x: 127 * T, y: 102 * T }, // 1: East side of Tomb
  { x: 133 * T, y: 96 * T },  // 2: NE Tomb terrace approach
  { x: 135 * T, y: 90 * T },  // 3: Throne Gate threshold
  { x: 135 * T, y: 85 * T },  // 4: Viaduct west bend
  { x: 149 * T, y: 85 * T },  // 5: Viaduct midpoint
  { x: 163 * T, y: 85 * T },  // 6: Viaduct east bend
  { x: 163 * T, y: 78 * T },  // 7: Throne Sanctum doorway
  { x: THRONE_POS.x, y: THRONE_POS.y + 40 }, // 8: Inside Throne Room
];

/**
 * Builds the exact ordered walkable route from the player's current world position
 * back along real corridors to Your Tomb and onward through the Throne Gate to the Throne.
 */
export function buildRouteToThroneFrom(playerX: number, playerY: number): Vec2[] {
  // Check if player is already past the NE terrace / inside the Throne viaduct or Sanctum
  if (playerX >= 131 * T && playerY <= 97 * T) {
    // Find nearest forward waypoint on the spine (indices 2..8)
    let bestIdx = 2;
    let bestDist = Infinity;
    for (let i = 2; i < THRONE_SPINE_WAYPOINTS.length; i++) {
      const d = dist(playerX, playerY, THRONE_SPINE_WAYPOINTS[i].x, THRONE_SPINE_WAYPOINTS[i].y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const startIdx = Math.min(THRONE_SPINE_WAYPOINTS.length - 1, bestIdx);
    return THRONE_SPINE_WAYPOINTS.slice(startIdx);
  }

  // Earth Path (North arm, y < 93*T)
  if (playerY < 93 * T && playerX >= 100 * T && playerX <= 140 * T) {
    const pre: Vec2[] = [];
    if (playerY < 24 * T) pre.push({ x: 120 * T, y: 24 * T });
    if (playerY < 51 * T) pre.push({ x: 120 * T, y: 51 * T });
    if (playerY < 79 * T) pre.push({ x: 120 * T, y: 79 * T });
    pre.push({ x: 120 * T, y: 95 * T });
    return [...pre, ...THRONE_SPINE_WAYPOINTS.slice(1)];
  }

  // Fire Path (South arm, y > 117*T)
  if (playerY > 117 * T && playerX >= 100 * T && playerX <= 140 * T) {
    const pre: Vec2[] = [];
    if (playerY > 182 * T) pre.push({ x: 120 * T, y: 182 * T });
    if (playerY > 156 * T) pre.push({ x: 120 * T, y: 156 * T });
    if (playerY > 130 * T) pre.push({ x: 120 * T, y: 130 * T });
    pre.push({ x: 120 * T, y: 115 * T });
    return [...pre, ...THRONE_SPINE_WAYPOINTS.slice(1)];
  }

  // Nature Path (West arm, x < 105*T)
  if (playerX < 105 * T) {
    const pre: Vec2[] = [];
    if (playerX < 28 * T) pre.push({ x: 28 * T, y: 105 * T });
    if (playerX < 57 * T) pre.push({ x: 57 * T, y: 105 * T });
    if (playerX < 88 * T) pre.push({ x: 88 * T, y: 105 * T });
    pre.push({ x: 107 * T, y: 105 * T });
    return [...pre, ...THRONE_SPINE_WAYPOINTS.slice(1)];
  }

  // Water Path (East arm, x > 135*T and y >= 93*T)
  if (playerX > 135 * T) {
    const pre: Vec2[] = [];
    if (playerX > 212 * T) pre.push({ x: 212 * T, y: 105 * T });
    if (playerX > 183 * T) pre.push({ x: 183 * T, y: 105 * T });
    if (playerX > 152 * T) pre.push({ x: 152 * T, y: 105 * T });
    pre.push({ x: 133 * T, y: 105 * T });
    return [...pre, ...THRONE_SPINE_WAYPOINTS.slice(2)];
  }

  // Inside Your Tomb
  return THRONE_SPINE_WAYPOINTS.slice(1);
}

/**
 * Advances the 38-second world color drain and the diegetic Guiding Golden Light
 * once all 12 elemental guardians have fallen.
 */
export function stepWorldDrainAndGuidingLight(state: GameState, dt: number): void {
  // Boss Rush (including the Preparation Temple) always runs in a vibrant, colored world without the Throne guiding wisp
  if (state.bossRush.active || state.bossRush.completed || state.bossRush.inTemple) {
    state.guidingLight.active = false;
    state.guidingLight.alpha = 0;
    state.guidingLight.trail = [];
    return;
  }

  const allDefeated = state.defeatedBosses.length >= ALL_BOSS_IDS.length;

  if (!allDefeated) {
    state.worldDrainProgress = 0;
    state.guidingLight.active = false;
    state.guidingLight.alpha = 0;
    return;
  }

  // 1. Gradual 38-second color drain across the dying world
  if (state.worldDrainProgress < 1) {
    state.worldDrainProgress = clamp(
      state.worldDrainProgress + dt / WORLD_COLOR_DRAIN_DURATION,
      0,
      1
    );
  }

  // 2. Guiding Golden Light — gently drifts along real walkable corridors toward Throne Room
  const gl = state.guidingLight;
  const px = state.player.x;
  const py = state.player.y;

  // Fade out gracefully once the player has entered the vibrant Ancient Throne Room
  const inThroneSanctum = computeThroneColorImmunity(px, py) >= 0.85;
  if (inThroneSanctum) {
    gl.alpha = Math.max(0, gl.alpha - dt * 1.1);
    if (gl.alpha <= 0.01) {
      gl.active = false;
      gl.trail = [];
    }
    return;
  }

  const route = buildRouteToThroneFrom(px, py);
  if (route.length === 0) return;

  // Compute the ideal target point ~82px ahead of the player along the real corridor route
  let targetX = route[0].x;
  let targetY = route[0].y;
  let remainingLead = 86;
  let cursorX = px;
  let cursorY = py;

  for (let i = 0; i < route.length; i++) {
    const wp = route[i];
    const segLen = dist(cursorX, cursorY, wp.x, wp.y);
    if (segLen >= remainingLead && segLen > 0.001) {
      const ratio = remainingLead / segLen;
      targetX = cursorX + (wp.x - cursorX) * ratio;
      targetY = cursorY + (wp.y - cursorY) * ratio;
      break;
    }
    remainingLead -= segLen;
    cursorX = wp.x;
    cursorY = wp.y;
    targetX = wp.x;
    targetY = wp.y;
  }

  // Initialize or gracefully reform nearby if player wandered away / switched path
  if (!gl.active) {
    gl.active = true;
    const dir = normalize(targetX - px, targetY - py);
    gl.x = px + dir.x * 38;
    gl.y = py + dir.y * 38;
    gl.alpha = 0.05;
    gl.trail = [];
    gl.reappearTimer = 0;
  }

  const distFromPlayer = dist(gl.x, gl.y, px, py);
  const distToTarget = dist(gl.x, gl.y, targetX, targetY);

  // If the player wandered far away from the light, dissolve gently and reform nearer along the true route
  if (distFromPlayer > 210 || distToTarget > 240) {
    gl.alpha = Math.max(0, gl.alpha - dt * 2.2);
    if (gl.alpha <= 0.04) {
      const dir = normalize(targetX - px, targetY - py);
      gl.x = px + dir.x * 46;
      gl.y = py + dir.y * 46;
      gl.trail = [];
      gl.reappearTimer = 0.25;
    }
  } else if (gl.reappearTimer > 0) {
    gl.reappearTimer = Math.max(0, gl.reappearTimer - dt);
  } else {
    // Check if near the Throne Gate passage (fade subtly as it slips through)
    const distToGate = dist(px, py, 135 * T, 90 * T);
    const targetAlpha = distToGate < 34 ? 0.55 : 0.92;
    gl.alpha += (targetAlpha - gl.alpha) * Math.min(1, dt * 2.6);
  }

  // Smooth organic drifting flight with subtle sinusoidal float
  gl.phase += dt * 2.6;
  const floatX = Math.sin(gl.phase * 1.1) * 5;
  const floatY = Math.cos(gl.phase * 1.45) * 4;
  const moveDx = targetX + floatX - gl.x;
  const moveDy = targetY + floatY - gl.y;
  const moveDist = Math.hypot(moveDx, moveDy);
  if (moveDist > 1) {
    const speed = clamp(42 + moveDist * 1.15, 42, 138);
    const step = Math.min(moveDist, speed * dt);
    gl.x += (moveDx / moveDist) * step;
    gl.y += (moveDy / moveDist) * step;
  }

  // Maintain delicate golden trail ribbon
  if (gl.alpha > 0.15) {
    const last = gl.trail[gl.trail.length - 1];
    if (!last || dist(last.x, last.y, gl.x, gl.y) >= 3.5) {
      gl.trail.push({ x: gl.x, y: gl.y, alpha: 0.78 * gl.alpha });
      if (gl.trail.length > 16) {
        gl.trail.shift();
      }
    }
  }
  for (let i = gl.trail.length - 1; i >= 0; i--) {
    gl.trail[i].alpha -= dt * 0.95;
    if (gl.trail[i].alpha <= 0) {
      gl.trail.splice(i, 1);
    }
  }
}

/**
 * Helper used when loading a 12/12 save or starting a completed demo state:
 * places the guiding light ready near the player along the route to the Throne.
 */
export function initializeGuidingLightForState(state: GameState, initialDrainProgress = 1): void {
  state.worldDrainProgress = clamp(initialDrainProgress, 0, 1);
  const route = buildRouteToThroneFrom(state.player.x, state.player.y);
  const first = route[0] ?? SANCTUARY_CENTER;
  const dir = normalize(first.x - state.player.x, first.y - state.player.y);
  state.guidingLight = {
    active: computeThroneColorImmunity(state.player.x, state.player.y) < 0.85,
    x: state.player.x + dir.x * 58,
    y: state.player.y + dir.y * 58,
    alpha: 0.9,
    phase: 0,
    reappearTimer: 0,
    trail: [],
  };
}
