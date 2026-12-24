import type { Rect, Vec2 } from './types';

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function normalize(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function angleWrap(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleLerp(a: number, b: number, t: number): number {
  return a + angleWrap(b - a) * t;
}

export function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const r = ar + br;
  return distSq(ax, ay, bx, by) <= r * r;
}

/**
 * Closest point on segment AB to point P, returning distance squared and hit point.
 * Used for fast arrow sweep checks so projectiles never tunnel through weak points or walls.
 */
export function segmentCircleIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  radius: number
): { hit: boolean; t: number; x: number; y: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-8) {
    const hit = distSq(ax, ay, cx, cy) <= radius * radius;
    return { hit, t: 0, x: ax, y: ay };
  }
  const t = clamp(((cx - ax) * abx + (cy - ay) * aby) / abLenSq, 0, 1);
  const px = ax + abx * t;
  const py = ay + aby * t;
  const hit = distSq(px, py, cx, cy) <= radius * radius;
  return { hit, t, x: px, y: py };
}

export function circleIntersectsRing(
  px: number,
  py: number,
  pr: number,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number
): boolean {
  const d = dist(px, py, cx, cy);
  return d + pr >= innerRadius && d - pr <= outerRadius;
}

export function circleInCone(
  px: number,
  py: number,
  pr: number,
  ox: number,
  oy: number,
  radius: number,
  angle: number,
  halfSpread: number
): boolean {
  const d = dist(ox, oy, px, py);
  if (d > radius + pr || d < 1e-4) return d <= radius + pr;
  const toPoint = Math.atan2(py - oy, px - ox);
  const diff = Math.abs(angleWrap(toPoint - angle));
  return diff <= halfSpread + Math.atan2(pr, Math.max(d, 1));
}

export function hash2D(x: number, y: number, seed = 1337): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
