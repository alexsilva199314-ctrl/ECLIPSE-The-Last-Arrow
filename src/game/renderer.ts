import { drawDetailedBoss, drawDetailedPlayer } from './entityArt';
import { resolveBossWeakPointWorld } from './weakPoints';
import {
  drawAncientThrone16,
  drawElementMonument16,
  drawMemorialMonument16,
} from './art/MemorialArt16Bit';
import { BossUnlockManager } from './progression/BossUnlockManager';
import { CentralHubManager } from './progression/CentralHubManager';
import { BIOME_PALETTES, getTileSprite, type SpriteBank } from './sprites';
import { hash2D } from './math';
import type { Arrow, GameState, Prop } from './types';
import {
  ARENAS,
  getArenaSealRects,
  getBiomeAtWorld,
  getTileAt,
  isPassageBlocked,
  SANCTUARY_CENTER,
  TILE_SIZE,
  TILE_VOID,
  TILE_WALL,
  TILE_WATER,
  WORLD_COLS,
  WORLD_ROWS,
  type WorldData,
} from './world';
import {
  computeWorldDesaturationAt,
  getWorldDrainFilterParams,
  THRONE_COLOR_SANCTUM_RECT,
} from './worldDrain';

export const VIRTUAL_WIDTH = 480;
export const VIRTUAL_HEIGHT = 270;

export interface CanvasProjection {
  scale: number;
  dw: number;
  dh: number;
  dx: number;
  dy: number;
}

/**
 * Pure PC canvas projection calculator: edge-to-edge crisp pixel cover scaling.
 */
export function computeCanvasProjection(
  canvasW: number,
  canvasH: number,
  virtualW = VIRTUAL_WIDTH,
  virtualH = VIRTUAL_HEIGHT
): CanvasProjection {
  const safeW = Math.max(1, canvasW);
  const safeH = Math.max(1, canvasH);
  const scale = Math.max(safeW / virtualW, safeH / virtualH);
  const dw = Math.ceil(virtualW * scale);
  const dh = Math.ceil(virtualH * scale);
  const dx = Math.floor((safeW - dw) / 2);
  const dy = Math.floor((safeH - dh) / 2);
  return { scale, dw, dh, dx, dy };
}

export class PixelRenderer {
  private buffer: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private worldBuffer: HTMLCanvasElement;
  private wbctx: CanvasRenderingContext2D;
  private lightBuffer: HTMLCanvasElement;
  private lctx: CanvasRenderingContext2D;
  private sprites: SpriteBank;
  private lightPunchStamp: HTMLCanvasElement;
  private glowAmberStamp: HTMLCanvasElement;
  private glowCyanStamp: HTMLCanvasElement;
  private glowEmeraldStamp: HTMLCanvasElement;
  private glowCrimsonStamp: HTMLCanvasElement;
  private glowWhiteStamp: HTMLCanvasElement;
  private vigOverlay: HTMLCanvasElement;

  constructor(sprites: SpriteBank) {
    this.sprites = sprites;
    this.buffer = document.createElement('canvas');
    this.buffer.width = VIRTUAL_WIDTH;
    this.buffer.height = VIRTUAL_HEIGHT;
    this.bctx = this.buffer.getContext('2d')!;
    this.bctx.imageSmoothingEnabled = false;

    this.worldBuffer = document.createElement('canvas');
    this.worldBuffer.width = VIRTUAL_WIDTH;
    this.worldBuffer.height = VIRTUAL_HEIGHT;
    this.wbctx = this.worldBuffer.getContext('2d')!;
    this.wbctx.imageSmoothingEnabled = false;

    this.lightBuffer = document.createElement('canvas');
    this.lightBuffer.width = VIRTUAL_WIDTH;
    this.lightBuffer.height = VIRTUAL_HEIGHT;
    this.lctx = this.lightBuffer.getContext('2d')!;

    this.lightPunchStamp = this.bakeRadialStamp(128, 'rgba(0,0,0,0.94)', 'rgba(0,0,0,0)');
    this.glowAmberStamp = this.bakeRadialStamp(96, 'rgba(245,164,66,0.28)', 'rgba(245,164,66,0)');
    this.glowCyanStamp = this.bakeRadialStamp(96, 'rgba(98,224,245,0.24)', 'rgba(98,224,245,0)');
    this.glowEmeraldStamp = this.bakeRadialStamp(96, 'rgba(118,230,193,0.24)', 'rgba(118,230,193,0)');
    this.glowCrimsonStamp = this.bakeRadialStamp(96, 'rgba(255,96,76,0.24)', 'rgba(255,96,76,0)');
    this.glowWhiteStamp = this.bakeRadialStamp(64, 'rgba(255,244,205,0.28)', 'rgba(255,244,205,0)');

    this.vigOverlay = document.createElement('canvas');
    this.vigOverlay.width = VIRTUAL_WIDTH;
    this.vigOverlay.height = VIRTUAL_HEIGHT;
    const vctx = this.vigOverlay.getContext('2d')!;
    const vig = vctx.createRadialGradient(
      VIRTUAL_WIDTH / 2,
      VIRTUAL_HEIGHT / 2,
      86,
      VIRTUAL_WIDTH / 2,
      VIRTUAL_HEIGHT / 2,
      280
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,12,0.56)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  }

  private bakeRadialStamp(size: number, innerColor: string, outerColor: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, half * 0.08, half, half, half);
    g.addColorStop(0, innerColor);
    g.addColorStop(1, outerColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  public render(
    displayCanvas: HTMLCanvasElement,
    state: GameState,
    world: WorldData
  ): void {
    const ctx = this.bctx;
    const pal = BIOME_PALETTES[state.currentBiome];

    // Trauma-squared decaying screen shake
    const shake = state.shakeTrauma * state.shakeTrauma;
    const shakeX = Math.round((Math.random() - 0.5) * 10 * shake);
    const shakeY = Math.round((Math.random() - 0.5) * 8 * shake);

    const camX = Math.round(state.cameraX - VIRTUAL_WIDTH / 2) + shakeX;
    const camY = Math.round(state.cameraY - VIRTUAL_HEIGHT / 2) + shakeY;

    // 1. Clear void background
    ctx.fillStyle = pal.voidBg;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // 2. Render visible tilemap
    const minTx = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const maxTx = Math.min(WORLD_COLS - 1, Math.ceil((camX + VIRTUAL_WIDTH) / TILE_SIZE) + 1);
    const minTy = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const maxTy = Math.min(WORLD_ROWS - 1, Math.ceil((camY + VIRTUAL_HEIGHT) / TILE_SIZE) + 1);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = getTileAt(world, tx, ty);
        if (tile === TILE_VOID) continue;
        const biome = getBiomeAtWorld(world, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8);
        const sx = tx * TILE_SIZE - camX;
        const sy = ty * TILE_SIZE - camY;
        const sprite = getTileSprite(this.sprites, biome, tile, tx, ty);
        ctx.drawImage(sprite, sx, sy);

        // Wall-to-floor ambient occlusion contact shadows for architectural depth
        if (tile !== TILE_WALL) {
          const north = getTileAt(world, tx, ty - 1);
          const west = getTileAt(world, tx - 1, ty);
          const east = getTileAt(world, tx + 1, ty);
          if (north === TILE_WALL) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.fillRect(sx, sy, TILE_SIZE, 2);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.19)';
            ctx.fillRect(sx, sy + 2, TILE_SIZE, 2);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
            ctx.fillRect(sx, sy + 4, TILE_SIZE, 2);
          }
          if (west === TILE_WALL) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.fillRect(sx, sy, 2, TILE_SIZE);
          }
          if (east === TILE_WALL) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
            ctx.fillRect(sx + TILE_SIZE - 1, sy, 1, TILE_SIZE);
          }
        }

        // Animated water shimmer ripples & moonlight reflections
        if (tile === TILE_WATER) {
          const wave = Math.sin(state.time * 2.1 + tx * 0.68 + ty * 0.52);
          if (wave > 0.62) {
            ctx.fillStyle = BIOME_PALETTES[biome].waterHighlight;
            ctx.globalAlpha = 0.36;
            const wx = ((tx * 5 + Math.floor(state.time * 4)) % 10);
            ctx.fillRect(sx + wx, sy + 5, 5, 1);
            ctx.globalAlpha = 0.18;
            ctx.fillRect(sx + wx + 1, sy + 10, 3, 1);
            ctx.globalAlpha = 1;
          }
          const subWave = Math.sin(state.time * 1.4 - tx * 0.9 + ty * 0.7);
          if (subWave > 0.85) {
            ctx.fillStyle = '#d9f8ff';
            ctx.globalAlpha = 0.24;
            ctx.fillRect(sx + ((tx * 7 + ty * 3) % 12), sy + 3, 2, 1);
            ctx.globalAlpha = 1;
          }
          // Subtle shoreline highlight & foam against non-water tile above
          const above = getTileAt(world, tx, ty - 1);
          if (above !== TILE_WATER && above !== TILE_VOID) {
            ctx.fillStyle = 'rgba(130, 210, 240, 0.28)';
            ctx.fillRect(sx, sy, TILE_SIZE, 2);
            ctx.fillStyle = 'rgba(218, 246, 255, 0.18)';
            const foamOff = Math.floor(state.time * 2 + tx) % 6;
            ctx.fillRect(sx + foamOff, sy + 2, 4, 1);
          }
        }
      }
    }

    // 2.5 Draw monumental handcrafted eclipse floor mosaics & cardinal wayfinding inlays
    this.drawFloorMosaics(ctx, state, camX, camY);

    // 3. Draw ALL active boss arena sealed barriers (entrance + exit) matching collision rects 1:1
    if (world.sealedBossId) {
      const sealRects = getArenaSealRects(world, world.sealedBossId);
      const pal = BIOME_PALETTES[world.arenas[world.sealedBossId].biome];
      const closeT = Math.max(0.15, Math.min(1, world.sealedGateProgress || 1));

      for (let rIdx = 0; rIdx < sealRects.length; rIdx++) {
        const gate = sealRects[rIdx];
        const gx = Math.round(gate.x - camX);
        const gy = Math.round(gate.y - camY);
        const horizontal = gate.w >= gate.h;

        // Ground shadow beneath the sealed monolith slab
        ctx.fillStyle = 'rgba(5, 7, 11, 0.72)';
        ctx.fillRect(gx - 1, gy + 2, gate.w + 2, gate.h + 2);

        // Two heavy carved stone doors sliding shut from both flanking walls to meet in the center
        if (horizontal) {
          const halfSpan = Math.ceil((gate.w / 2) * closeT);
          // Left slab
          ctx.fillStyle = pal.wallFaceDark;
          ctx.fillRect(gx, gy, halfSpan, gate.h);
          ctx.fillStyle = pal.wallCap;
          ctx.fillRect(gx, gy + 2, Math.max(0, halfSpan - 1), gate.h - 6);
          ctx.fillStyle = pal.wallCapHighlight;
          ctx.fillRect(gx, gy + 2, Math.max(0, halfSpan - 1), 2);
          // Right slab
          const rx = gx + gate.w - halfSpan;
          ctx.fillStyle = pal.wallFaceDark;
          ctx.fillRect(rx, gy, halfSpan, gate.h);
          ctx.fillStyle = pal.wallCap;
          ctx.fillRect(rx + 1, gy + 2, Math.max(0, halfSpan - 1), gate.h - 6);
          ctx.fillStyle = pal.wallCapHighlight;
          ctx.fillRect(rx + 1, gy + 2, Math.max(0, halfSpan - 1), 2);
        } else {
          const halfSpan = Math.ceil((gate.h / 2) * closeT);
          // Top slab
          ctx.fillStyle = pal.wallFaceDark;
          ctx.fillRect(gx, gy, gate.w, halfSpan);
          ctx.fillStyle = pal.wallCap;
          ctx.fillRect(gx + 2, gy, gate.w - 4, Math.max(0, halfSpan - 1));
          ctx.fillStyle = pal.wallCapHighlight;
          ctx.fillRect(gx + 2, gy, 2, Math.max(0, halfSpan - 1));
          // Bottom slab
          const by = gy + gate.h - halfSpan;
          ctx.fillStyle = pal.wallFaceDark;
          ctx.fillRect(gx, by, gate.w, halfSpan);
          ctx.fillStyle = pal.wallCap;
          ctx.fillRect(gx + 2, by + 1, gate.w - 4, Math.max(0, halfSpan - 1));
          ctx.fillStyle = pal.wallCapHighlight;
          ctx.fillRect(gx + 2, by + 1, 2, Math.max(0, halfSpan - 1));
        }

        // Exact collision perimeter frame + pulsing elemental seal glyphs
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.72 + Math.sin(state.time * 4.5) * 0.22;
        ctx.strokeRect(gx + 0.5, gy + 0.5, gate.w - 1, gate.h - 1);

        const span = Math.max(gate.w, gate.h);
        for (let i = 8; i < span - 6; i += 12) {
          const pulse = 0.45 + Math.sin(state.time * 4.2 + i * 0.4) * 0.35;
          ctx.globalAlpha = pulse * closeT;
          ctx.fillStyle = pal.accent;
          if (horizontal) {
            ctx.fillRect(gx + i, gy + 5, 3, gate.h - 10);
          } else {
            ctx.fillRect(gx + 5, gy + i, gate.w - 10, 3);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // 3.5 Draw sealed ancient stone passages & stone-mechanism opening animations
    this.drawProgressionPassages(ctx, state, world, camX, camY);

    // 4. Floor decals (slam craters, scorch marks)
    for (let i = 0; i < state.decals.length; i++) {
      const d = state.decals[i];
      const dx = Math.round(d.x - camX);
      const dy = Math.round(d.y - camY);
      if (dx < -40 || dx > VIRTUAL_WIDTH + 40 || dy < -40 || dy > VIRTUAL_HEIGHT + 40) continue;
      ctx.globalAlpha = d.alpha * 0.7;
      ctx.fillStyle = '#0e1116';
      ctx.beginPath();
      ctx.ellipse(dx, dy, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4e585c';
      ctx.lineWidth = 1;
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(dx + Math.cos(a) * 3, dy + Math.sin(a) * 2);
        ctx.lineTo(dx + Math.cos(a) * d.radius * 0.9, dy + Math.sin(a) * d.radius * 0.68);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 5. Hazard telegraph rings / floor warnings (under actors for crisp readability)
    this.drawHazardsFloor(ctx, state, camX, camY);

    // 6. Boss charge telegraph line (Hollow Stag)
    if (state.activeBossId) {
      const boss = state.bosses[state.activeBossId];
      if (boss.telegraphLine) {
        const l = boss.telegraphLine;
        ctx.save();
        ctx.strokeStyle = l.progress > 0.6 ? '#fff0d0' : '#76e6c1';
        ctx.globalAlpha = 0.25 + l.progress * 0.55;
        ctx.lineWidth = 1 + (1 - l.progress) * 4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(l.x1 - camX, l.y1 - camY);
        ctx.lineTo(l.x2 - camX, l.y2 - camY);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. Recall tether thread when player recalls arrow
    if (state.arrow.state === 'returning') {
      ctx.save();
      ctx.strokeStyle = '#ffe5a3';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(state.player.x - camX, state.player.y - 3 - camY);
      ctx.lineTo(state.arrow.x - camX, state.arrow.y - camY);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Aim sightline when drawing bow
    if (state.player.alive && state.arrow.state === 'charging') {
      const p = state.player;
      const len = 36 + p.drawCharge * 92;
      const x1 = p.x - camX + Math.cos(p.aimAngle) * 10;
      const y1 = p.y - 3 - camY + Math.sin(p.aimAngle) * 10;
      const x2 = x1 + Math.cos(p.aimAngle) * len;
      const y2 = y1 + Math.sin(p.aimAngle) * len;
      ctx.save();
      ctx.strokeStyle = p.drawCharge >= 0.9 ? '#ffe8a3' : '#d6e3df';
      ctx.globalAlpha = 0.25 + p.drawCharge * 0.35;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // Full-charge golden lock-in gleam at the bow tip
      if (p.drawCharge >= 0.98) {
        const pulse = 0.72 + 0.28 * Math.sin(state.time * 18);
        ctx.setLineDash([]);
        ctx.strokeStyle = '#fff5cc';
        ctx.globalAlpha = 0.82 * pulse;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x1, y1, 3.6 + pulse * 1.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.fillRect(Math.round(x1 - 1), Math.round(y1 - 1), 2, 2);
      }
      ctx.restore();
    }

    // 9. Collect Y-sorted drawables (props, player, bosses)
    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];

    const foregroundProps: Array<{ prop: Prop; px: number; py: number }> = [];

    for (let i = 0; i < world.props.length; i++) {
      const prop = world.props[i];
      if (prop.destroyed) continue;
      const px = prop.x - camX;
      const py = prop.y - camY;
      if (px < -64 || px > VIRTUAL_WIDTH + 64 || py < -74 || py > VIRTUAL_HEIGHT + 64) continue;
      if (prop.kind === 'foreground_arch' || prop.kind === 'foreground_canopy') {
        foregroundProps.push({ prop, px, py });
        continue;
      }
      const isGroundFlat =
        prop.kind === 'lily_pad' ||
        prop.kind === 'rubble' ||
        prop.kind === 'bones' ||
        prop.kind === 'fern' ||
        prop.kind === 'furnace_vent';
      drawList.push({
        y: isGroundFlat ? prop.y - 40 : prop.y,
        draw: () => this.drawProp(ctx, prop, px, py, state, world),
      });
    }

    // Combat Tutorial Awakening Sentinel Construct
    if (state.tutorial.active && state.tutorial.sentinel.alive) {
      const s = state.tutorial.sentinel;
      drawList.push({
        y: s.y,
        draw: () => this.drawTutorialSentinel(ctx, state, s.x - camX, s.y - camY),
      });
    }

    // Player roll afterimages
    for (let i = 0; i < state.player.trailGhosts.length; i++) {
      const g = state.player.trailGhosts[i];
      drawList.push({
        y: g.y - 1,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = g.alpha * 0.45;
          ctx.fillStyle = '#7eaeb0';
          ctx.beginPath();
          ctx.ellipse(g.x - camX, g.y - 5 - camY, 5, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#c44252';
          ctx.fillRect(Math.round(g.x - camX - 2), Math.round(g.y - 7 - camY), 4, 2);
          ctx.restore();
        },
      });
    }

    // Player (high-detail sprite renderer)
    drawList.push({
      y: state.player.y,
      draw: () => drawDetailedPlayer(ctx, state.player, state.arrow, camX, camY, state.time),
    });

    // Permanent boss memorial monuments spawned upon boss defeat
    for (let i = 0; i < state.memorials.length; i++) {
      const m = state.memorials[i];
      const mx = Math.round(m.x - camX);
      const my = Math.round(m.y - camY);
      if (mx < -64 || mx > VIRTUAL_WIDTH + 64 || my < -64 || my > VIRTUAL_HEIGHT + 64) continue;
      drawList.push({
        y: m.y + 4,
        draw: () => this.drawMemorialMonument(ctx, m, mx, my, state),
      });
    }

    // Active or sleeping visible bosses (high-detail articulated renderers)
    for (const id of Object.keys(state.bosses) as Array<keyof typeof state.bosses>) {
      const b = state.bosses[id];
      if (b.defeated) continue;
      const bx = b.x - camX;
      const by = b.y - camY;
      if (bx < -116 || bx > VIRTUAL_WIDTH + 116 || by < -116 || by > VIRTUAL_HEIGHT + 116) continue;
      drawList.push({
        y: b.y + 8,
        draw: () => drawDetailedBoss(ctx, b, camX, camY, state.time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) {
      drawList[i].draw();
    }

    // 10. Arrow projectile & trail
    this.drawArrow(ctx, state.arrow, camX, camY, state.time);

    // 11. Active airborne hazards (rocks, orbs, fire waves, tentacles, arcs, pillars, beams)
    this.drawHazardsAir(ctx, state, camX, camY);

    // 11.5 Foreground depth overhangs (arches, forest canopy boughs over player)
    for (let i = 0; i < foregroundProps.length; i++) {
      const fp = foregroundProps[i];
      this.drawForegroundProp(ctx, fp.prop, fp.px, fp.py, state);
    }

    // 12. Pooled particles
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      if (!p.active) continue;
      const px = Math.round(p.x - camX);
      const py = Math.round(p.y - p.z - camY);
      if (px < -6 || px > VIRTUAL_WIDTH + 6 || py < -6 || py > VIRTUAL_HEIGHT + 6) continue;
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 12.5 Crisp expanding combat impact rings (weak-point hits, deflections, rolls, eruptions)
    for (let i = 0; i < state.hitRings.length; i++) {
      const r = state.hitRings[i];
      const rx = Math.round(r.x - camX);
      const ry = Math.round(r.y - camY);
      if (rx < -80 || rx > VIRTUAL_WIDTH + 80 || ry < -80 || ry > VIRTUAL_HEIGHT + 80) continue;
      const t = r.life / Math.max(0.01, r.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.6, r.lineWidth * (1 - t * 0.55));
      ctx.beginPath();
      ctx.ellipse(rx, ry, r.radius, r.radius * 0.86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Ambient atmospheric motes (biome-tuned dust, glowing fireflies, cavern mist, rising embers)
    for (let i = 0; i < state.ambientMotes.length; i++) {
      const m = state.ambientMotes[i];
      const mx = Math.round(m.x - camX);
      const my = Math.round(m.y - camY);
      if (mx < 0 || mx >= VIRTUAL_WIDTH || my < 0 || my >= VIRTUAL_HEIGHT) continue;
      const twinkle = 0.5 + 0.5 * Math.sin(state.time * (state.currentBiome === 'forest' ? 3.2 : 2.0) + m.phase);
      const isFirefly = state.currentBiome === 'forest' && i % 3 === 0;
      const isEmber = state.currentBiome === 'ashen' && i % 2 === 0;
      ctx.globalAlpha = m.alpha * (isFirefly ? 0.35 + 0.65 * twinkle : 0.55 + 0.45 * twinkle);
      ctx.fillStyle = isFirefly ? '#a8ffdf' : isEmber ? '#ff9e44' : pal.moteColor;
      const sz = isFirefly && twinkle > 0.7 ? 2 : m.size;
      ctx.fillRect(mx, my, sz, sz);
      if (isFirefly && twinkle > 0.78) {
        ctx.globalAlpha = 0.22 * twinkle;
        ctx.fillRect(mx - 1, my - 1, sz + 2, sz + 2);
      }
    }
    ctx.globalAlpha = 1;

    // 14. Dynamic atmospheric lighting & vignette pass
    this.drawLighting(ctx, state, world, camX, camY);

    // 14.5 Gradual World Color Drain + Vibrant Ancient Throne Room Exception + Crisp Protagonist
    // Boss Rush always renders in full vibrant color (never desaturated/greyscale)
    const globalDesat =
      state.bossRush.active || state.bossRush.completed || state.bossRush.inTemple
        ? 0
        : computeWorldDesaturationAt(
            0,
            0,
            state.defeatedBosses.length,
            state.worldDrainProgress
          );
    if (globalDesat > 0.015) {
      // Snapshot the vibrant lit world into worldBuffer
      this.wbctx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      this.wbctx.drawImage(this.buffer, 0, 0);

      // Fast native Canvas 2D desaturation & cold dying-world atmosphere (zero CSS filter overhead)
      const fp = getWorldDrainFilterParams(globalDesat);
      const desatAlpha = Math.max(0, Math.min(1, 1 - fp.saturate));
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = desatAlpha;
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(14, 19, 28, ${(fp.coldVeilAlpha + (1 - fp.brightness) * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      ctx.restore();

      // Exception: The Ancient Throne Room remains 100% vibrant and golden in stark contrast
      const tx0 = Math.round(THRONE_COLOR_SANCTUM_RECT.x - camX);
      const ty0 = Math.round(THRONE_COLOR_SANCTUM_RECT.y - camY);
      const tw = THRONE_COLOR_SANCTUM_RECT.w;
      const th = THRONE_COLOR_SANCTUM_RECT.h;
      const featherH = 44;

      if (tx0 + tw > 0 && tx0 < VIRTUAL_WIDTH && ty0 + th + featherH > 0 && ty0 < VIRTUAL_HEIGHT) {
        // Restore 100% vibrant Throne Sanctum interior
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx0, ty0, tw, th);
        ctx.clip();
        ctx.drawImage(this.worldBuffer, 0, 0);
        // Subtle warm golden living aura exclusive to the Throne Room
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(235, 192, 94, ${(0.075 * globalDesat).toFixed(3)})`;
        ctx.fillRect(tx0, ty0, tw, th);
        ctx.restore();

        // Soft feathered golden threshold along the grand ascent stairs (southern border)
        const steps = 6;
        const bandH = Math.ceil(featherH / steps);
        for (let s = 0; s < steps; s++) {
          const alpha = (1 - (s + 0.5) / steps) * 0.85;
          const by = ty0 + th + s * bandH;
          if (by >= VIRTUAL_HEIGHT || by + bandH <= 0) continue;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.rect(tx0, by, tw, bandH);
          ctx.clip();
          ctx.drawImage(this.worldBuffer, 0, 0);
          ctx.restore();
        }
      }

      // Re-draw protagonist & arrow crisply unfiltered so the hero stands out vividly against the grey world
      drawDetailedPlayer(ctx, state.player, state.arrow, camX, camY, state.time);
      this.drawArrow(ctx, state.arrow, camX, camY, state.time);
    }

    // 14.8 Diegetic Guiding Golden Light (always luminous & vivid after 12/12 bosses fall)
    this.drawGuidingLight(ctx, state, camX, camY);

    // 14.9 Off-screen / viewport-edge golden chevron pointing to player's single arrow
    this.drawOffscreenArrowIndicator(ctx, state, camX, camY);

    // 15. Screen impact flash & smooth dark transition fade (death dissolve / Return to Tomb)
    if (state.flashAlpha > 0.01) {
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      ctx.globalAlpha = 1;
    }
    if (state.fadeAlpha > 0.01) {
      ctx.fillStyle = '#05060a';
      ctx.globalAlpha = Math.min(1, state.fadeAlpha);
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      ctx.globalAlpha = 1;
    }

    // 16. Scale buffer crisply onto display canvas with pixelated crispness
    const dctx = displayCanvas.getContext('2d')!;
    dctx.imageSmoothingEnabled = false;
    dctx.fillStyle = pal.voidBg;
    dctx.fillRect(0, 0, displayCanvas.width, displayCanvas.height);

    const proj = computeCanvasProjection(displayCanvas.width, displayCanvas.height);
    dctx.drawImage(this.buffer, proj.dx, proj.dy, proj.dw, proj.dh);
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    prop: Prop,
    x: number,
    y: number,
    state: GameState,
    world: WorldData
  ): void {
    const t = state.time;
    const rx = Math.round(x);
    const ry = Math.round(y);
    const seed = hash2D(Math.round(prop.x), Math.round(prop.y));

    if (prop.kind === 'lily_pad') {
      ctx.fillStyle = '#143330';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 1, 8, 5.5, 0, 0.25, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#204f47';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 7, 4.8, 0, 0.25, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#337062';
      ctx.fillRect(rx - 3, ry - 2, 4, 2);
      if (seed > 0.65) {
        // Pale twilight lotus bud
        ctx.fillStyle = '#d9ecf0';
        ctx.fillRect(rx + 1, ry - 2, 2, 2);
        ctx.fillStyle = '#b0dde8';
        ctx.fillRect(rx, ry - 1, 1, 1);
      }
      return;
    }

    if (prop.kind === 'rubble') {
      // Scattered weathered broken masonry stones
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(rx - 7, ry - 1, 14, 4);
      ctx.fillStyle = prop.biome === 'ashen' ? '#2c2020' : '#262f33';
      ctx.fillRect(rx - 6, ry - 3, 5, 4);
      ctx.fillRect(rx + 1, ry - 2, 6, 3);
      ctx.fillStyle = prop.biome === 'ashen' ? '#4a3635' : '#465359';
      ctx.fillRect(rx - 5, ry - 3, 4, 2);
      ctx.fillRect(rx + 2, ry - 2, 4, 1);
      ctx.fillRect(rx - 1, ry + 1, 3, 2);
      ctx.fillStyle = prop.biome === 'ashen' ? '#634845' : '#65757a';
      ctx.fillRect(rx - 5, ry - 3, 2, 1);
      if (prop.biome === 'forest' || prop.biome === 'sanctuary') {
        ctx.fillStyle = '#2d523f';
        ctx.fillRect(rx - 6, ry - 1, 2, 2);
      }
      return;
    }

    if (prop.kind === 'bones') {
      // Bleached pale skeletal remnants from fallen challengers
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(rx - 6, ry, 12, 3);
      ctx.fillStyle = '#9ea6a1';
      ctx.fillRect(rx - 5, ry - 1, 6, 1);
      ctx.fillRect(rx + 1, ry - 2, 4, 1);
      ctx.fillRect(rx - 2, ry + 1, 5, 1);
      // Tiny skull silhouette
      ctx.fillStyle = '#c9d1cb';
      ctx.fillRect(rx + 2, ry - 4, 4, 3);
      ctx.fillStyle = '#24292e';
      ctx.fillRect(rx + 3, ry - 3, 1, 1);
      ctx.fillRect(rx + 5, ry - 3, 1, 1);
      return;
    }

    if (prop.kind === 'fern') {
      const sway = Math.sin(t * 1.9 + seed * 12) > 0.35 ? 1 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 1, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#143025';
      ctx.fillRect(rx - 6 + sway, ry - 3, 5, 2);
      ctx.fillRect(rx + 1 + sway, ry - 3, 5, 2);
      ctx.fillRect(rx - 3, ry - 6, 6, 3);
      ctx.fillStyle = '#24523f';
      ctx.fillRect(rx - 5 + sway, ry - 4, 4, 2);
      ctx.fillRect(rx + 1 + sway, ry - 4, 4, 2);
      ctx.fillRect(rx - 2, ry - 7 + sway, 4, 2);
      ctx.fillStyle = '#3b7a5e';
      ctx.fillRect(rx - 1, ry - 7 + sway, 2, 1);
      if (seed > 0.72) {
        ctx.fillStyle = '#76e6c1';
        ctx.fillRect(rx + sway, ry - 6, 1, 1);
      }
      return;
    }

    // Soft grounded contact shadow ellipse for upright props
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(rx, ry + 2, Math.max(6, prop.radius + 3), Math.max(4, prop.radius * 0.56), 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle vertical water reflection beneath glowing props over/near water
    const southWater = getTileAt(
      world,
      Math.floor(prop.x / TILE_SIZE),
      Math.floor((prop.y + 18) / TILE_SIZE)
    ) === TILE_WATER;
    if (southWater && (prop.kind === 'crystal' || prop.kind === 'lantern' || prop.kind === 'brazier')) {
      const refCol = prop.kind === 'brazier' && prop.biome !== 'temple' ? '#f5a442' : '#62e0f5';
      const shim = Math.sin(t * 4.5 + prop.x) * 1.5;
      ctx.save();
      ctx.fillStyle = refCol;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(Math.round(rx - 3 + shim), ry + 7, 6, 3);
      ctx.globalAlpha = 0.1;
      ctx.fillRect(Math.round(rx - 2 - shim), ry + 11, 4, 4);
      ctx.restore();
    }

    switch (prop.kind) {
      case 'sarcophagus': {
        // Monumental Ancient Opened Sarcophagus at the heart of Your Tomb
        const allDead = state.defeatedBosses.length >= 12;
        const hub = CentralHubManager.evaluate(state.defeatedBosses);

        // Wide stepped funerary plinth
        ctx.fillStyle = '#14181e';
        ctx.fillRect(rx - 28, ry - 8, 56, 20);
        ctx.fillStyle = '#252c35';
        ctx.fillRect(rx - 26, ry - 10, 52, 18);
        ctx.fillStyle = '#38414d';
        ctx.fillRect(rx - 25, ry - 10, 50, 2);
        // Subtle weathering cracks on plinth
        ctx.fillStyle = '#11151b';
        ctx.fillRect(rx - 18, ry + 2, 5, 1);
        ctx.fillRect(rx + 14, ry - 4, 1, 5);

        // Main carved funerary stone casket (hollowed, opened from within)
        ctx.fillStyle = '#1a2028';
        ctx.fillRect(rx - 21, ry - 18, 36, 20);
        ctx.fillStyle = '#333d47';
        ctx.fillRect(rx - 20, ry - 19, 34, 19);
        ctx.fillStyle = '#4e5b66';
        ctx.fillRect(rx - 19, ry - 19, 32, 2);
        ctx.fillRect(rx - 19, ry - 18, 2, 16);

        // Dark hollowed burial cavity inside the opened sarcophagus
        ctx.fillStyle = '#07090d';
        ctx.fillRect(rx - 16, ry - 15, 26, 12);
        // Faint resting dust & pale linen imprint inside cavity
        ctx.fillStyle = '#1d222b';
        ctx.fillRect(rx - 13, ry - 11, 20, 4);
        ctx.fillStyle = '#313742';
        ctx.fillRect(rx - 11, ry - 10, 6, 2);
        // Inner golden eclipse trim along cavity rim
        ctx.strokeStyle = allDead ? 'rgba(130, 138, 154, 0.35)' : 'rgba(230, 195, 115, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 16.5, ry - 15.5, 27, 13);

        // Heavy carved stone lid pushed ajar to the east/south-east side
        ctx.save();
        ctx.translate(rx + 15, ry - 7);
        ctx.rotate(0.24);
        ctx.fillStyle = '#141920';
        ctx.fillRect(-7, -12, 16, 24);
        ctx.fillStyle = '#3d4854';
        ctx.fillRect(-6, -11, 14, 22);
        ctx.fillStyle = '#5c6b78';
        ctx.fillRect(-5, -11, 12, 2);
        ctx.fillRect(-5, -10, 2, 20);
        // Carved eclipse emblem & cracked seal across the displaced lid
        ctx.strokeStyle = allDead ? '#5d6473' : '#d6b66d';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(1, -2, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#12161d';
        ctx.fillRect(-3, 4, 8, 1);
        ctx.fillRect(2, 5, 1, 4);
        ctx.restore();

        // 4 subtle elemental seal pips recessed along the dais edge
        const seals: Array<{ el: 'earth' | 'nature' | 'water' | 'fire'; ox: number; oy: number; col: string }> = [
          { el: 'earth', ox: -3, oy: -21, col: '#e6c373' },
          { el: 'nature', ox: -24, oy: -4, col: '#76e6c1' },
          { el: 'water', ox: 24, oy: -4, col: '#6bc5e8' },
          { el: 'fire', ox: -3, oy: 9, col: '#ff8a42' },
        ];
        for (const s of seals) {
          const mState = hub.monuments[s.el];
          const lit = !allDead && mState.completed;
          ctx.fillStyle = lit ? s.col : '#161a20';
          ctx.fillRect(rx + s.ox - 2, ry + s.oy - 2, 4, 4);
          if (lit) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(rx + s.ox - 1, ry + s.oy - 1, 2, 2);
          } else if (!allDead) {
            ctx.fillStyle = s.col;
            ctx.globalAlpha = 0.24 + (mState.litTiers / 3) * 0.55;
            ctx.fillRect(rx + s.ox - 1, ry + s.oy - 1, 2, 2);
            ctx.globalAlpha = 1;
          }
        }

        // Delicate floating dust & soft golden light mote drifting above the opened casket
        if (!allDead) {
          const driftY = Math.round(Math.sin(t * 1.6) * 2);
          ctx.fillStyle = '#ffe5a3';
          ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2.4);
          ctx.fillRect(rx - 4, ry - 25 + driftY, 1, 1);
          ctx.fillRect(rx + 2, ry - 29 - driftY, 1, 1);
          ctx.fillRect(rx - 9, ry - 22 - driftY, 1, 1);
          ctx.globalAlpha = 1;
        }
        break;
      }

      case 'origin_monument': {
        // Weathered hooded-archer funerary statue resembling the protagonist
        // Cracked stepped stone pedestal with eclipse engraving
        ctx.fillStyle = '#181e25';
        ctx.fillRect(rx - 11, ry - 6, 22, 9);
        ctx.fillStyle = '#343f48';
        ctx.fillRect(rx - 10, ry - 7, 20, 3);
        ctx.fillStyle = '#52616c';
        ctx.fillRect(rx - 9, ry - 7, 18, 1);
        // Engraved eclipse circle on pedestal front
        ctx.strokeStyle = 'rgba(214, 182, 109, 0.52)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, ry - 2, 2.5, 0, Math.PI * 2);
        ctx.stroke();

        // Carved stone traveler cloak matching protagonist silhouette
        ctx.fillStyle = '#1f2830';
        ctx.fillRect(rx - 7, ry - 25, 14, 19);
        ctx.fillStyle = '#3d4c56';
        ctx.fillRect(rx - 6, ry - 24, 12, 17);
        ctx.fillStyle = '#5b6d78';
        ctx.fillRect(rx - 6, ry - 24, 4, 15);
        // Sculpted stone bone-mantle & faded crimson scarf remnant
        ctx.fillStyle = '#75828a';
        ctx.fillRect(rx - 7, ry - 26, 14, 4);
        ctx.fillStyle = '#5c3138';
        ctx.fillRect(rx - 1, ry - 24, 3, 7);
        // Carved recurve bow resting diagonally across shoulder
        ctx.strokeStyle = '#7c7669';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx + 3, ry - 18, 7, -1.2, 1.1);
        ctx.stroke();
        // Tapered stone hood with eroded shadow face
        ctx.fillStyle = '#253038';
        ctx.fillRect(rx - 5, ry - 34, 10, 9);
        ctx.fillStyle = '#4f606b';
        ctx.fillRect(rx - 4, ry - 33, 8, 7);
        ctx.fillStyle = '#6f828c';
        ctx.fillRect(rx - 3, ry - 34, 5, 2);
        ctx.fillStyle = '#11161b';
        ctx.fillRect(rx - 2, ry - 29, 4, 3);
        // Weathering crack & moss tuft
        ctx.fillStyle = '#14191f';
        ctx.fillRect(rx + 1, ry - 20, 2, 1);
        ctx.fillRect(rx + 2, ry - 19, 1, 4);
        ctx.fillStyle = '#2b523e';
        ctx.fillRect(rx - 8, ry - 8, 3, 3);
        break;
      }

      case 'wall_relief': {
        // Carved funerary relief tablet embedded into the northern tomb wall
        ctx.fillStyle = '#141920';
        ctx.fillRect(rx - 15, ry - 22, 30, 22);
        ctx.fillStyle = '#2c3540';
        ctx.fillRect(rx - 14, ry - 21, 28, 20);
        ctx.fillStyle = '#475563';
        ctx.fillRect(rx - 13, ry - 21, 26, 2);
        // Inner carved frieze recess
        ctx.fillStyle = '#181f27';
        ctx.fillRect(rx - 11, ry - 17, 22, 13);
        // Carved eclipse sun & kneeling silhouette glyphs
        const glow = 0.45 + 0.3 * Math.sin(t * 2.2 + seed * 8);
        ctx.strokeStyle = `rgba(230, 195, 115, ${glow.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, ry - 12, 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#5f6f7d';
        ctx.fillRect(rx - 9, ry - 9, 2, 4);
        ctx.fillRect(rx - 6, ry - 8, 2, 3);
        ctx.fillRect(rx + 4, ry - 8, 2, 3);
        ctx.fillRect(rx + 7, ry - 9, 2, 4);
        // Crack across tablet corner
        ctx.fillStyle = '#0e1217';
        ctx.fillRect(rx + 5, ry - 19, 1, 5);
        ctx.fillRect(rx + 6, ry - 15, 3, 1);
        break;
      }

      case 'shrine_altar': {
        // Grand Hub Eclipse Seal Altar with stepped dais & 4 pulsing boss runes
        ctx.fillStyle = '#1b2226';
        ctx.fillRect(rx - 26, ry - 6, 52, 16);
        ctx.fillStyle = '#2c353a';
        ctx.fillRect(rx - 25, ry - 7, 50, 14);
        ctx.fillStyle = '#1e2529';
        ctx.fillRect(rx - 22, ry - 12, 44, 18);
        ctx.fillStyle = '#3b464a';
        ctx.fillRect(rx - 20, ry - 17, 40, 20);
        ctx.fillStyle = '#5a686b';
        ctx.fillRect(rx - 18, ry - 17, 36, 2);
        // Carved stone corner notches
        ctx.fillStyle = '#1a2024';
        ctx.fillRect(rx - 20, ry - 17, 2, 2);
        ctx.fillRect(rx + 18, ry - 17, 2, 2);
        // Dark eclipse ring inlaid on altar top
        ctx.fillStyle = '#0a0d12';
        ctx.beginPath();
        ctx.ellipse(rx, ry - 7, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        const allDead = state.defeatedBosses.length >= 12;
        ctx.strokeStyle = allDead ? '#4f5466' : '#c9a962';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rx, ry - 7, 12, 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 4 cardinal elemental pips on altar top
        const hub = CentralHubManager.evaluate(state.defeatedBosses);
        const seals: Array<{ el: 'earth' | 'nature' | 'water' | 'fire'; ox: number; oy: number; col: string }> = [
          { el: 'earth', ox: 0, oy: -13, col: '#e6c373' },
          { el: 'nature', ox: -15, oy: -7, col: '#76e6c1' },
          { el: 'water', ox: 15, oy: -7, col: '#6bc5e8' },
          { el: 'fire', ox: 0, oy: 0, col: '#ff8a42' },
        ];
        for (const s of seals) {
          const mState = hub.monuments[s.el];
          const lit = !allDead && mState.completed;
          ctx.fillStyle = lit ? s.col : '#161a20';
          ctx.fillRect(rx + s.ox - 2, ry + s.oy - 2, 4, 4);
          if (lit) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(rx + s.ox - 1, ry + s.oy - 1, 2, 2);
          } else if (!allDead) {
            ctx.fillStyle = s.col;
            ctx.globalAlpha = 0.22 + (mState.litTiers / 3) * 0.55;
            ctx.fillRect(rx + s.ox - 1, ry + s.oy - 1, 2, 2);
            ctx.globalAlpha = 1;
          }
        }
        // Central floating eclipse orb (goes dark and cold once all 12 guardians fall)
        const bob = allDead ? 0 : Math.round(Math.sin(t * 2) * 1.5);
        const orbY = ry - 27 + bob;
        ctx.strokeStyle = allDead ? 'rgba(120, 126, 145, 0.25)' : 'rgba(230, 195, 115, 0.42)';
        ctx.beginPath();
        ctx.arc(rx, orbY, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.arc(rx, orbY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = allDead ? '#525768' : '#e6c373';
        ctx.beginPath();
        ctx.arc(rx, orbY, 6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'brazier': {
        // Wrought-iron footed brazier with layered animated flame
        ctx.fillStyle = '#1a171a';
        ctx.fillRect(rx - 6, ry - 9, 12, 11);
        ctx.fillStyle = '#332d30';
        ctx.fillRect(rx - 5, ry - 8, 10, 9);
        ctx.fillStyle = '#171316';
        ctx.fillRect(rx - 2, ry - 7, 1, 8);
        ctx.fillRect(rx + 1, ry - 7, 1, 8);
        ctx.fillStyle = '#544a4d';
        ctx.fillRect(rx - 6, ry - 11, 12, 3);
        ctx.fillStyle = '#1c1718';
        ctx.fillRect(rx - 4, ry - 10, 8, 2);
        const flick = Math.floor(t * 11 + prop.x * 0.3) % 4;
        const flameCol =
          prop.biome === 'temple' ? '#62e0f5' : prop.biome === 'forest' ? '#76e6c1' : '#f5a442';
        const innerCol = prop.biome === 'temple' || prop.biome === 'forest' ? '#ebffff' : '#ffe894';
        const tipCol = prop.biome === 'temple' ? '#b8f7ff' : prop.biome === 'forest' ? '#d4fff0' : '#ff6b2b';
        ctx.fillStyle = tipCol;
        ctx.fillRect(rx - 4, ry - 14 - (flick === 1 ? 1 : 0), 8, 4);
        ctx.fillStyle = flameCol;
        ctx.fillRect(rx - 3, ry - 16 - (flick === 2 ? 1 : 0), 6, 6);
        ctx.fillRect(rx - 2 + (flick === 3 ? 1 : 0), ry - 19 - (flick % 2), 4, 3);
        ctx.fillStyle = innerCol;
        ctx.fillRect(rx - 1, ry - 15, 2, 4);
        // Rising ember spark
        const sparkY = ry - 20 - Math.floor((t * 14 + seed * 30) % 10);
        ctx.fillStyle = innerCol;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(rx + (flick % 2 === 0 ? -2 : 2), sparkY, 1, 1);
        ctx.globalAlpha = 1;
        break;
      }

      case 'lantern': {
        ctx.fillStyle = '#202833';
        ctx.fillRect(rx - 4, ry - 11, 8, 13);
        ctx.fillStyle = '#384654';
        ctx.fillRect(rx - 3, ry - 10, 6, 11);
        ctx.fillStyle = '#5c6e80';
        ctx.fillRect(rx - 5, ry - 13, 10, 2);
        ctx.fillRect(rx - 2, ry - 15, 4, 2);
        ctx.fillStyle = '#62e0f5';
        ctx.fillRect(rx - 2, ry - 10, 4, 5);
        ctx.fillStyle = '#e8fcff';
        ctx.fillRect(rx - 1, ry - 9, 2, 3);
        break;
      }

      case 'banner': {
        const wave = Math.sin(t * 2.8 + seed * 10);
        const sway = wave > 0.3 ? 1 : wave < -0.3 ? -1 : 0;
        const mainCol =
          prop.biome === 'ashen' ? '#6e2326' : prop.biome === 'temple' ? '#244b61' : prop.biome === 'forest' ? '#264d3e' : '#572630';
        const trimCol =
          prop.biome === 'temple' ? '#62e0f5' : prop.biome === 'forest' ? '#76e6c1' : '#d6b66d';
        // Timber pole & iron crossbar
        ctx.fillStyle = '#261e1a';
        ctx.fillRect(rx - 1, ry - 32, 2, 34);
        ctx.fillStyle = '#52443b';
        ctx.fillRect(rx - 7, ry - 29, 14, 2);
        ctx.fillStyle = trimCol;
        ctx.fillRect(rx - 8, ry - 29, 1, 2);
        ctx.fillRect(rx + 7, ry - 29, 1, 2);
        // Hanging tattered cloth banner
        ctx.fillStyle = mainCol;
        ctx.fillRect(rx - 5, ry - 27, 10, 14);
        ctx.fillRect(rx - 5 + sway, ry - 13, 4, 5);
        ctx.fillRect(rx + 1 + sway, ry - 13, 4, 4);
        ctx.fillRect(rx - 1 + sway, ry - 13, 2, 7);
        // Subtle stitched eclipse emblem
        ctx.fillStyle = trimCol;
        ctx.fillRect(rx - 2, ry - 23, 4, 4);
        ctx.fillStyle = mainCol;
        ctx.fillRect(rx - 1, ry - 22, 2, 2);
        ctx.fillRect(rx - 5, ry - 27, 10, 1);
        break;
      }

      case 'urn': {
        const dark = prop.biome === 'ashen' ? '#261c1d' : '#2e2b2e';
        const mid = prop.biome === 'ashen' ? '#4a3533' : '#524d52';
        const rim = prop.biome === 'ashen' ? '#6e4d49' : '#736c70';
        ctx.fillStyle = dark;
        ctx.fillRect(rx - 4, ry - 8, 8, 10);
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 3, ry - 7, 6, 8);
        ctx.fillStyle = rim;
        ctx.fillRect(rx - 3, ry - 9, 6, 2);
        ctx.fillStyle = '#181417';
        ctx.fillRect(rx - 2, ry - 9, 4, 1);
        ctx.fillStyle = '#8a8278';
        ctx.fillRect(rx - 2, ry - 5, 1, 4);
        break;
      }

      case 'pillar':
      case 'pillar_broken': {
        const h = prop.kind === 'pillar' ? 34 : 18;
        const dark = prop.biome === 'ashen' ? '#261c1d' : '#263036';
        const mid = prop.biome === 'ashen' ? '#453232' : '#46545c';
        const lit = prop.biome === 'ashen' ? '#634744' : '#6b7c82';
        // Base plinth
        ctx.fillStyle = dark;
        ctx.fillRect(rx - 9, ry - 4, 18, 6);
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 8, ry - 4, 16, 2);
        // Column shaft
        ctx.fillStyle = dark;
        ctx.fillRect(rx - 7, ry - h, 14, h);
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 6, ry - h + 2, 12, h - 4);
        ctx.fillStyle = lit;
        ctx.fillRect(rx - 6, ry - h + 2, 2, h - 4);
        // Carved vertical flutes & hairline cracks
        ctx.fillStyle = '#171d22';
        ctx.fillRect(rx - 3, ry - h + 4, 1, h - 8);
        ctx.fillRect(rx + 2, ry - h + 4, 1, h - 8);
        ctx.fillRect(rx - 1, ry - Math.round(h * 0.55), 3, 1);
        ctx.fillRect(rx + 1, ry - Math.round(h * 0.55) + 1, 1, 3);
        // Capital cornice
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 9, ry - h - 2, 18, 4);
        ctx.fillStyle = lit;
        ctx.fillRect(rx - 8, ry - h - 2, 16, 1);
        if (prop.kind === 'pillar_broken') {
          ctx.fillStyle = dark;
          ctx.fillRect(rx - 8, ry - h - 2, 4, 2);
          ctx.fillRect(rx + 4, ry - h - 1, 5, 1);
        }
        // Draping moss or glowing sigil
        if (prop.biome !== 'ashen') {
          ctx.fillStyle = '#264f3c';
          ctx.fillRect(rx - 7, ry - h + 3, 3, 6);
          ctx.fillStyle = '#387054';
          ctx.fillRect(rx - 7, ry - h + 3, 2, 3);
          ctx.fillStyle = '#2b5440';
          ctx.fillRect(rx + 4, ry - 7, 3, 4);
        } else {
          ctx.fillStyle = '#ff9e44';
          ctx.globalAlpha = 0.25;
          ctx.fillRect(rx - 1, ry - h + 7, 2, 6);
          ctx.globalAlpha = 1;
        }
        break;
      }

      case 'arch': {
        // Ruined carved stone gateway arch framing alternate biome paths
        const dark = prop.biome === 'ashen' ? '#241a1b' : '#1f282e';
        const mid = prop.biome === 'ashen' ? '#423030' : '#3d4c54';
        const lit = prop.biome === 'ashen' ? '#634643' : '#63767d';
        const accent =
          prop.biome === 'temple'
            ? '#62e0f5'
            : prop.biome === 'forest'
              ? '#76e6c1'
              : prop.biome === 'ashen'
                ? '#ff9e44'
                : '#d6b66d';
        // Left & right plinths and jambs (wide enough to walk under visually!)
        ctx.fillStyle = dark;
        ctx.fillRect(rx - 18, ry - 26, 7, 28);
        ctx.fillRect(rx + 11, ry - 26, 7, 28);
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 17, ry - 25, 5, 25);
        ctx.fillRect(rx + 12, ry - 25, 5, 25);
        ctx.fillStyle = lit;
        ctx.fillRect(rx - 17, ry - 25, 2, 23);
        ctx.fillRect(rx + 12, ry - 25, 2, 23);
        // Broken lintel crossbar overhead
        ctx.fillStyle = dark;
        ctx.fillRect(rx - 20, ry - 32, 40, 8);
        ctx.fillStyle = mid;
        ctx.fillRect(rx - 19, ry - 31, 38, 5);
        ctx.fillStyle = lit;
        ctx.fillRect(rx - 18, ry - 31, 36, 2);
        // Subtle notch / weathered crack on keystone
        ctx.fillStyle = '#14191d';
        ctx.fillRect(rx + 5, ry - 32, 4, 3);
        ctx.fillRect(rx - 2, ry - 28, 1, 4);
        // Tiny glowing carved keystone rune
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.42 + 0.25 * Math.sin(t * 2 + seed * 8);
        ctx.fillRect(rx - 1, ry - 29, 2, 3);
        ctx.globalAlpha = 1;
        // Draping moss wisps
        if (prop.biome !== 'ashen') {
          ctx.fillStyle = '#2a5943';
          ctx.fillRect(rx - 14, ry - 24, 3, 5);
          ctx.fillRect(rx + 9, ry - 24, 2, 6);
          ctx.fillRect(rx - 5, ry - 25, 2, 3);
        }
        break;
      }

      case 'statue': {
        // Weathered hooded guardian monument with pedestal & cloak folds
        ctx.fillStyle = '#1d2429';
        ctx.fillRect(rx - 10, ry - 6, 20, 9);
        ctx.fillStyle = '#3e4a52';
        ctx.fillRect(rx - 9, ry - 6, 18, 2);
        // Draped torso & shoulders
        ctx.fillStyle = '#283238';
        ctx.fillRect(rx - 7, ry - 25, 14, 19);
        ctx.fillStyle = '#47555e';
        ctx.fillRect(rx - 6, ry - 24, 12, 17);
        ctx.fillStyle = '#62737a';
        ctx.fillRect(rx - 6, ry - 24, 3, 15);
        // Cloak fold shadow
        ctx.fillStyle = '#1e262b';
        ctx.fillRect(rx - 2, ry - 20, 1, 13);
        ctx.fillRect(rx + 2, ry - 19, 1, 12);
        // Hooded head & shadowed face
        ctx.fillStyle = '#4f5e66';
        ctx.fillRect(rx - 5, ry - 32, 10, 8);
        ctx.fillStyle = '#6e7e85';
        ctx.fillRect(rx - 4, ry - 32, 8, 2);
        ctx.fillStyle = '#13181c';
        ctx.fillRect(rx - 2, ry - 29, 4, 4);
        // Ancient inlaid golden blade/emblem held against chest
        ctx.fillStyle = '#d6b66d';
        ctx.fillRect(rx - 1, ry - 20, 2, 10);
        ctx.fillRect(rx - 3, ry - 18, 6, 1);
        // Subtle reactive eye glint when player approaches or seals are broken
        const sDist = Math.hypot(state.player.x - prop.x, state.player.y - prop.y);
        const eyeAlpha = Math.max(
          state.defeatedBosses.length > 0 ? 0.35 + state.defeatedBosses.length * 0.14 : 0,
          sDist < 120 ? (1 - sDist / 120) * 0.72 : 0
        );
        if (eyeAlpha > 0.08) {
          ctx.fillStyle = prop.biome === 'ashen' ? '#ff9e44' : prop.biome === 'forest' ? '#76e6c1' : '#ffe5a3';
          ctx.globalAlpha = eyeAlpha * (0.75 + 0.25 * Math.sin(t * 3 + seed * 6));
          ctx.fillRect(rx - 1, ry - 28, 1, 1);
          ctx.fillRect(rx + 1, ry - 28, 1, 1);
          ctx.globalAlpha = 1;
        }
        // Moss patches
        if (prop.biome !== 'ashen') {
          ctx.fillStyle = '#2e5742';
          ctx.fillRect(rx + 3, ry - 24, 4, 3);
          ctx.fillRect(rx - 8, ry - 7, 3, 3);
        }
        break;
      }

      case 'log': {
        // Mossy fallen ancient forest timber
        ctx.fillStyle = '#241913';
        ctx.fillRect(rx - 12, ry - 4, 24, 7);
        ctx.fillStyle = '#3b291f';
        ctx.fillRect(rx - 11, ry - 3, 22, 5);
        ctx.fillStyle = '#523b2c';
        ctx.fillRect(rx - 11, ry - 3, 22, 1);
        // Hollow ring end
        ctx.fillStyle = '#1c120d';
        ctx.fillRect(rx + 9, ry - 2, 3, 3);
        // Moss blanket & tiny glowing shelf cap
        ctx.fillStyle = '#25523d';
        ctx.fillRect(rx - 8, ry - 4, 9, 3);
        ctx.fillStyle = '#3a7859';
        ctx.fillRect(rx - 7, ry - 4, 6, 1);
        ctx.fillStyle = '#76e6c1';
        ctx.fillRect(rx + 3, ry - 5, 3, 2);
        break;
      }

      case 'stalagmite': {
        // Wet faceted limestone cavern spire
        ctx.fillStyle = '#182430';
        ctx.fillRect(rx - 6, ry - 4, 12, 6);
        ctx.fillStyle = '#273847';
        ctx.beginPath();
        ctx.moveTo(rx - 5, ry);
        ctx.lineTo(rx - 1, ry - 18);
        ctx.lineTo(rx + 5, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#405a6e';
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry);
        ctx.lineTo(rx - 1, ry - 17);
        ctx.lineTo(rx, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#89c4db';
        ctx.fillRect(rx - 1, ry - 15, 1, 5);
        break;
      }

      case 'fallen_armor': {
        // Abandoned scorched knight armor & broken blade in Ashen Sanctuary
        ctx.fillStyle = '#1b1416';
        ctx.fillRect(rx - 7, ry - 4, 14, 7);
        ctx.fillStyle = '#4a3d40';
        ctx.fillRect(rx - 5, ry - 5, 8, 5);
        ctx.fillStyle = '#6b5a5c';
        ctx.fillRect(rx - 4, ry - 5, 6, 1);
        // Slumped helmet
        ctx.fillStyle = '#362c2e';
        ctx.fillRect(rx + 2, ry - 6, 5, 5);
        ctx.fillStyle = '#140f10';
        ctx.fillRect(rx + 4, ry - 4, 2, 1);
        // Broken blade resting beside armor
        ctx.fillStyle = '#756666';
        ctx.fillRect(rx - 8, ry - 1, 5, 1);
        ctx.fillStyle = '#ff9e44';
        ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 3 + seed * 9);
        ctx.fillRect(rx - 1, ry - 3, 1, 1);
        ctx.globalAlpha = 1;
        break;
      }

      case 'tree':
      case 'tree_ancient': {
        const big = prop.kind === 'tree_ancient';
        const trunkW = big ? 13 : 9;
        const trunkH = big ? 22 : 15;
        // Gnarled roots & textured bark
        ctx.fillStyle = '#1a130f';
        ctx.fillRect(rx - trunkW / 2 - 3, ry - 2, trunkW + 6, 5);
        ctx.fillStyle = '#2d2019';
        ctx.fillRect(rx - trunkW / 2, ry - trunkH, trunkW, trunkH + 2);
        ctx.fillStyle = '#473428';
        ctx.fillRect(rx - trunkW / 2 + 1, ry - trunkH, 2, trunkH);
        ctx.fillStyle = '#1e1510';
        ctx.fillRect(rx + 1, ry - trunkH + 3, 1, trunkH - 5);
        // Multi-tiered dark fantasy canopy with moonlit rim
        const cr = big ? 21 : 15;
        const cy = ry - trunkH - (big ? 9 : 6);
        const sway = Math.round(Math.sin(t * 1.4 + seed * 10) * 0.6);
        ctx.fillStyle = '#0d1c16';
        ctx.beginPath();
        ctx.arc(rx + sway, cy + 3, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#173327';
        ctx.beginPath();
        ctx.arc(rx - 5 + sway, cy - 1, cr * 0.78, 0, Math.PI * 2);
        ctx.arc(rx + 6 + sway, cy, cr * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#264d3b';
        ctx.beginPath();
        ctx.arc(rx - 2 + sway, cy - 6, cr * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#366950';
        ctx.beginPath();
        ctx.arc(rx - 4 + sway, cy - 9, cr * 0.32, 0, Math.PI * 2);
        ctx.fill();
        if (big) {
          // Subtle bioluminescent hanging moss wisps
          ctx.fillStyle = '#76e6c1';
          ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2 + seed * 8);
          ctx.fillRect(rx - 11 + sway, cy + 9, 1, 6);
          ctx.fillRect(rx + 9 + sway, cy + 8, 1, 7);
          ctx.fillRect(rx - 2 + sway, cy + 12, 1, 4);
          ctx.globalAlpha = 1;
        }
        break;
      }

      case 'crystal': {
        const col = prop.biome === 'temple' ? '#62e0f5' : '#6bc5e8';
        const deep = prop.biome === 'temple' ? '#173b4f' : '#1b354d';
        ctx.fillStyle = deep;
        ctx.fillRect(rx - 6, ry - 4, 12, 6);
        // Back side shard
        ctx.fillStyle = deep;
        ctx.beginPath();
        ctx.moveTo(rx - 6, ry);
        ctx.lineTo(rx - 4, ry - 11);
        ctx.lineTo(rx - 1, ry);
        ctx.closePath();
        ctx.fill();
        // Main tall faceted crystal
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry);
        ctx.lineTo(rx - 1, ry - 17);
        ctx.lineTo(rx + 4, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d4faff';
        ctx.beginPath();
        ctx.moveTo(rx - 1, ry - 17);
        ctx.lineTo(rx + 1, ry - 2);
        ctx.lineTo(rx - 3, ry - 2);
        ctx.closePath();
        ctx.fill();
        // Side crystal shard
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(rx + 2, ry);
        ctx.lineTo(rx + 5, ry - 10);
        ctx.lineTo(rx + 7, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 4 + prop.x);
        ctx.fillRect(rx - 1, ry - 16, 1, 2);
        ctx.globalAlpha = 1;
        break;
      }

      case 'lore_stone': {
        // Mossy carved ancient monolith with pulsing glyph inscription
        ctx.fillStyle = '#1b2226';
        ctx.fillRect(rx - 9, ry - 4, 18, 6);
        ctx.fillStyle = '#283238';
        ctx.fillRect(rx - 8, ry - 19, 16, 18);
        ctx.fillStyle = '#3f4c54';
        ctx.fillRect(rx - 7, ry - 21, 14, 4);
        ctx.fillStyle = '#607078';
        ctx.fillRect(rx - 6, ry - 21, 12, 1);
        // Subtle moss trim
        if (prop.biome !== 'ashen') {
          ctx.fillStyle = '#2c5440';
          ctx.fillRect(rx - 8, ry - 16, 3, 4);
          ctx.fillRect(rx + 5, ry - 7, 3, 4);
        }
        // Pulsing carved rune
        const pulse = 0.5 + 0.45 * Math.sin(t * 2.8 + prop.x);
        ctx.fillStyle = BIOME_PALETTES[prop.biome].accent;
        ctx.globalAlpha = pulse;
        ctx.fillRect(rx - 3, ry - 16, 6, 1);
        ctx.fillRect(rx - 1, ry - 14, 2, 8);
        ctx.fillRect(rx - 4, ry - 10, 8, 1);
        ctx.fillRect(rx - 2, ry - 6, 4, 1);
        ctx.globalAlpha = 1;
        break;
      }

      case 'resonance_bell': {
        // Ornate bronze-gold eclipse practice bell suspended on a carved stone frame
        const pulse = state.bellPulses[prop.id] ?? 0;
        const sway = pulse > 0 ? Math.sin(t * 28) * pulse * 2.6 : Math.sin(t * 1.2 + seed * 6) * 0.25;
        // Ground stone base & twin uprights
        ctx.fillStyle = '#191e24';
        ctx.fillRect(rx - 10, ry - 3, 20, 6);
        ctx.fillStyle = '#39434b';
        ctx.fillRect(rx - 9, ry - 3, 18, 2);
        ctx.fillStyle = '#252d35';
        ctx.fillRect(rx - 8, ry - 22, 3, 19);
        ctx.fillRect(rx + 5, ry - 22, 3, 19);
        ctx.fillStyle = '#4e5c66';
        ctx.fillRect(rx - 8, ry - 22, 1, 18);
        ctx.fillRect(rx + 5, ry - 22, 1, 18);
        // Arch crossbar
        ctx.fillStyle = '#2b333c';
        ctx.fillRect(rx - 10, ry - 25, 20, 4);
        ctx.fillStyle = '#60707a';
        ctx.fillRect(rx - 9, ry - 25, 18, 1);
        // Hanging eclipse bell body (sways and glows brightly when struck!)
        const bx = Math.round(rx + sway);
        const by = ry - 15;
        if (pulse > 0.04) {
          ctx.save();
          ctx.strokeStyle = '#ffe9a3';
          ctx.globalAlpha = pulse * 0.85;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by + 3, 7 + (1 - pulse) * 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#5e4620';
        ctx.fillRect(bx - 1, ry - 22, 2, 4);
        ctx.fillStyle = pulse > 0.2 ? '#fff0b3' : '#c9a050';
        ctx.fillRect(bx - 3, by - 2, 6, 3);
        ctx.fillRect(bx - 4, by + 1, 8, 5);
        ctx.fillStyle = pulse > 0.2 ? '#ffffff' : '#f2d384';
        ctx.fillRect(bx - 5, by + 5, 10, 2);
        ctx.fillRect(bx - 2, by - 1, 2, 5);
        // Clapper & subtle golden eclipse center dot
        ctx.fillStyle = pulse > 0.1 ? '#ffffff' : '#ffe599';
        ctx.fillRect(bx - 1, by + 7, 2, 2);
        ctx.fillStyle = '#181410';
        ctx.fillRect(bx, by + 2, 1, 2);
        break;
      }

      case 'memory_journal': {
        // Carved dark-slate lectern holding an illuminated eclipse tome of memories
        const bob = Math.sin(t * 2.4) * 0.7;
        ctx.fillStyle = '#161b22';
        ctx.fillRect(rx - 8, ry - 3, 16, 6);
        ctx.fillStyle = '#2d3740';
        ctx.fillRect(rx - 5, ry - 15, 10, 13);
        ctx.fillStyle = '#475561';
        ctx.fillRect(rx - 5, ry - 15, 2, 12);
        // Slanted stone desk top
        ctx.fillStyle = '#202730';
        ctx.fillRect(rx - 9, ry - 19, 18, 5);
        ctx.fillStyle = '#4c5a66';
        ctx.fillRect(rx - 8, ry - 19, 16, 1);
        // Open gilded book pages
        ctx.fillStyle = '#5c4128';
        ctx.fillRect(rx - 7, ry - 21, 14, 5);
        ctx.fillStyle = '#f2e7cc';
        ctx.fillRect(rx - 6, ry - 21, 5, 4);
        ctx.fillRect(rx + 1, ry - 21, 5, 4);
        ctx.fillStyle = '#c9a659';
        ctx.fillRect(rx - 5, ry - 20, 3, 1);
        ctx.fillRect(rx + 2, ry - 20, 3, 1);
        ctx.fillRect(rx - 5, ry - 18, 4, 1);
        // Subtle floating golden dust mote above the open tome
        ctx.fillStyle = '#ffe9a3';
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3.8);
        ctx.fillRect(rx - 1, Math.round(ry - 25 + bob), 2, 2);
        ctx.globalAlpha = 1;
        break;
      }

      case 'boss_rush_altar': {
        // Appears inside Your Tomb after completing the game (persists via postGameUnlocked), and ALWAYS inside the Boss Rush Preparation Temple
        if (!state.endingCompleted && !state.postGameUnlocked && !state.bossRush.inTemple) break;
        const flicker = Math.sin(t * 8.5) * 1.2;
        const glowPulse = 0.65 + 0.35 * Math.sin(t * 4.2);
        // Stepped crimson-trimmed obsidian altar
        ctx.fillStyle = '#181115';
        ctx.fillRect(rx - 10, ry - 3, 20, 6);
        ctx.fillStyle = '#362228';
        ctx.fillRect(rx - 8, ry - 16, 16, 14);
        ctx.fillStyle = '#59363d';
        ctx.fillRect(rx - 8, ry - 16, 2, 13);
        // Golden eclipse ring emblem carved on front face
        ctx.fillStyle = '#e6c373';
        ctx.fillRect(rx - 3, ry - 12, 6, 1);
        ctx.fillRect(rx - 3, ry - 7, 6, 1);
        ctx.fillRect(rx - 3, ry - 11, 1, 4);
        ctx.fillRect(rx + 2, ry - 11, 1, 4);
        // Crimson-gold awakened flame & floating blade crest
        ctx.fillStyle = '#c94b5a';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(rx - 4, Math.round(ry - 23 + flicker * 0.4), 8, 7);
        ctx.fillStyle = '#ff9e44';
        ctx.fillRect(rx - 3, Math.round(ry - 26 + flicker * 0.6), 6, 7);
        ctx.fillStyle = '#fff1b8';
        ctx.globalAlpha = glowPulse;
        ctx.fillRect(rx - 1, Math.round(ry - 29 + flicker * 0.8), 2, 8);
        ctx.fillRect(rx - 4, Math.round(ry - 25 + flicker * 0.5), 8, 2);
        ctx.globalAlpha = 1;
        break;
      }

      case 'training_dummy': {
        // 16-bit Runic Practice Target inside the Boss Rush Preparation Temple
        const hitAmt = Math.min(1, state.trainingDummyHitTimer / 0.36);
        const recoil = hitAmt > 0 ? Math.sin(t * 48) * hitAmt * 2.8 : 0;
        const bx = Math.round(rx + recoil);
        const by = ry;
        // Stone pedestal base & timber/iron upright post
        ctx.fillStyle = '#181c22';
        ctx.fillRect(rx - 9, ry - 3, 18, 6);
        ctx.fillStyle = '#38414a';
        ctx.fillRect(rx - 8, ry - 3, 16, 2);
        ctx.fillStyle = '#2d231c';
        ctx.fillRect(bx - 2, by - 22, 4, 20);
        // Crossbar shoulders
        ctx.fillStyle = '#473629';
        ctx.fillRect(bx - 9, by - 18, 18, 3);
        // Armored target crest (flashes radiant white-gold when struck)
        ctx.fillStyle = hitAmt > 0.25 ? '#fff3cc' : '#252c36';
        ctx.fillRect(bx - 7, by - 23, 14, 13);
        ctx.fillStyle = hitAmt > 0.25 ? '#ffffff' : '#4a5566';
        ctx.fillRect(bx - 6, by - 22, 12, 11);
        ctx.fillStyle = hitAmt > 0.25 ? '#ffe082' : '#181d25';
        ctx.fillRect(bx - 4, by - 20, 8, 7);
        // Golden diamond weak-point bullseye matching boss weak points
        const bullPulse = 0.72 + Math.sin(t * 4.6) * 0.28;
        ctx.fillStyle = hitAmt > 0.15 ? '#ffffff' : '#e6c373';
        ctx.globalAlpha = hitAmt > 0.15 ? 1 : bullPulse;
        ctx.fillRect(bx - 1, by - 19, 2, 5);
        ctx.fillRect(bx - 3, by - 17, 6, 1);
        ctx.fillStyle = '#fff5d1';
        ctx.fillRect(bx - 1, by - 17, 2, 1);
        ctx.globalAlpha = 1;
        // Impact shock halo on hit
        if (hitAmt > 0.05) {
          ctx.save();
          ctx.strokeStyle = '#fff1b8';
          ctx.globalAlpha = hitAmt * 0.9;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(bx, by - 16, 6 + (1 - hitAmt) * 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'mushroom': {
        const glow = prop.biome === 'forest' ? '#76e6c1' : '#6ec4a7';
        ctx.fillStyle = '#243b35';
        ctx.fillRect(rx - 1, ry - 2, 2, 4);
        ctx.fillStyle = glow;
        ctx.fillRect(rx - 4, ry - 5, 8, 3);
        ctx.fillStyle = '#ccfff0';
        ctx.fillRect(rx - 2, ry - 6, 4, 2);
        // Tiny second cap
        ctx.fillStyle = glow;
        ctx.fillRect(rx + 2, ry - 3, 3, 2);
        break;
      }

      case 'sword_stuck': {
        ctx.fillStyle = '#241e20';
        ctx.fillRect(rx - 2, ry - 14, 3, 16);
        ctx.fillStyle = '#63595a';
        ctx.fillRect(rx - 1, ry - 14, 2, 14);
        ctx.fillStyle = '#8a7a7a';
        ctx.fillRect(rx - 5, ry - 11, 10, 2);
        ctx.fillStyle = '#ff9e44';
        ctx.fillRect(rx - 1, ry - 16, 2, 2);
        break;
      }

      case 'watcher': {
        const fade = state.watcherFades[prop.id] ?? 1;
        if (fade <= 0.02) break;
        const bob = Math.sin(t * 1.4 + seed * 10) * 1;
        ctx.save();
        ctx.globalAlpha = fade * 0.78;
        ctx.fillStyle = '#090c12';
        ctx.fillRect(rx - 4, Math.round(ry - 24 + bob), 8, 22);
        ctx.fillRect(rx - 6, Math.round(ry - 16 + bob), 12, 12);
        ctx.beginPath();
        ctx.arc(rx, Math.round(ry - 25 + bob), 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6d7b3';
        ctx.globalAlpha = fade * (0.45 + 0.35 * Math.sin(t * 2.2));
        ctx.fillRect(rx - 2, Math.round(ry - 25 + bob), 1, 1);
        ctx.fillRect(rx + 1, Math.round(ry - 25 + bob), 1, 1);
        ctx.restore();
        break;
      }

      case 'element_monument': {
        const hub = CentralHubManager.evaluate(state.defeatedBosses);
        const el = prop.element ?? 'earth';
        const m = hub.monuments[el];
        drawElementMonument16(ctx, el, rx, ry, m.litTiers, m.extinguished, t);
        break;
      }

      case 'ancient_throne': {
        drawAncientThrone16(ctx, rx, ry, state.interactThrone, t);
        break;
      }

      case 'mineral_cluster': {
        ctx.fillStyle = '#24201c';
        ctx.fillRect(rx - 8, ry - 4, 16, 6);
        ctx.fillStyle = '#4f463c';
        ctx.fillRect(rx - 7, ry - 12, 5, 11);
        ctx.fillRect(rx + 2, ry - 10, 5, 9);
        ctx.fillStyle = '#c49648';
        ctx.fillRect(rx - 3, ry - 16, 6, 15);
        ctx.fillStyle = '#fff0be';
        ctx.fillRect(rx - 1, ry - 15, 2, 7);
        break;
      }

      case 'root_cluster': {
        ctx.fillStyle = '#241a12';
        ctx.fillRect(rx - 9, ry - 4, 18, 6);
        ctx.fillStyle = '#3f2e20';
        ctx.fillRect(rx - 8, ry - 11, 5, 10);
        ctx.fillRect(rx + 3, ry - 12, 5, 11);
        ctx.fillRect(rx - 4, ry - 14, 8, 12);
        ctx.fillStyle = '#3d784d';
        ctx.fillRect(rx - 5, ry - 15, 10, 3);
        ctx.fillStyle = '#76e6c1';
        ctx.fillRect(rx - 1, ry - 13, 2, 2);
        break;
      }

      case 'waterfall_basin': {
        const flow = Math.floor(t * 8) % 6;
        ctx.fillStyle = '#152938';
        ctx.fillRect(rx - 12, ry - 6, 24, 10);
        ctx.fillStyle = '#2e688c';
        ctx.fillRect(rx - 10, ry - 4, 20, 6);
        ctx.fillStyle = '#7cd7f5';
        ctx.fillRect(rx - 6 + (flow % 3), ry - 3, 12, 2);
        ctx.fillStyle = '#d4faff';
        ctx.fillRect(rx - 4, ry - 14, 8, 11);
        ctx.fillStyle = '#5bb5d9';
        ctx.fillRect(rx - 3, ry - 12 + flow, 2, 4);
        ctx.fillRect(rx + 1, ry - 14 + ((flow + 3) % 6), 2, 4);
        break;
      }

      case 'furnace_vent': {
        const pulse = 0.55 + Math.sin(t * 4.5 + seed * 10) * 0.45;
        ctx.fillStyle = '#1c1212';
        ctx.fillRect(rx - 9, ry - 5, 18, 10);
        ctx.fillStyle = '#3d2522';
        ctx.fillRect(rx - 8, ry - 4, 16, 8);
        ctx.fillStyle = '#ff6a26';
        ctx.globalAlpha = pulse;
        ctx.fillRect(rx - 6, ry - 2, 12, 4);
        ctx.fillStyle = '#ffe594';
        ctx.fillRect(rx - 3, ry - 1, 6, 2);
        ctx.globalAlpha = 1;
        // Iron grate bars
        ctx.fillStyle = '#211515';
        ctx.fillRect(rx - 4, ry - 4, 1, 8);
        ctx.fillRect(rx, ry - 4, 1, 8);
        ctx.fillRect(rx + 4, ry - 4, 1, 8);
        break;
      }
    }
  }

  private drawForegroundProp(
    ctx: CanvasRenderingContext2D,
    prop: Prop,
    x: number,
    y: number,
    state: GameState
  ): void {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const nearPlayer = Math.hypot(state.player.x - prop.x, state.player.y - prop.y) < 38;
    ctx.save();
    ctx.globalAlpha = nearPlayer ? 0.55 : 0.88;
    if (prop.kind === 'foreground_arch') {
      const dark = prop.biome === 'ashen' ? '#1c1314' : '#161c22';
      const mid = prop.biome === 'ashen' ? '#362424' : '#2f3b44';
      const lit = prop.biome === 'ashen' ? '#573a38' : '#52646e';
      ctx.fillStyle = dark;
      ctx.fillRect(rx - 34, ry - 46, 68, 12);
      ctx.fillStyle = mid;
      ctx.fillRect(rx - 32, ry - 45, 64, 9);
      ctx.fillStyle = lit;
      ctx.fillRect(rx - 31, ry - 45, 62, 2);
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(rx - 22, ry - 36, 44, 4);
    } else if (prop.kind === 'foreground_canopy') {
      const sway = Math.round(Math.sin(state.time * 1.2 + prop.x * 0.04) * 1.2);
      ctx.fillStyle = '#0b1812';
      ctx.beginPath();
      ctx.ellipse(rx + sway, ry - 36, 30, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#183628';
      ctx.beginPath();
      ctx.ellipse(rx - 8 + sway, ry - 39, 18, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(rx + 10 + sway, ry - 37, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#295740';
      ctx.fillRect(rx - 14 + sway, ry - 43, 14, 3);
      ctx.fillRect(rx + 4 + sway, ry - 41, 10, 2);
    }
    ctx.restore();
  }

  private drawProgressionPassages(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    world: WorldData,
    camX: number,
    camY: number
  ): void {
    const passages = Object.values(world.passages);
    for (let i = 0; i < passages.length; i++) {
      const p = passages[i];
      const anim = state.passageAnims.find((a) => a.id === p.id);
      const blocked = isPassageBlocked(world, p.id);
      if (!blocked && !anim) continue;

      const rx = Math.round(p.rect.x - camX);
      const ry = Math.round(p.rect.y - camY);
      if (rx + p.rect.w < -24 || rx > VIRTUAL_WIDTH + 24 || ry + p.rect.h < -24 || ry > VIRTUAL_HEIGHT + 24) {
        continue;
      }

      const openRatio = anim ? Math.min(1, anim.progress) : 0;
      const accent = BossUnlockManager.getElementColor(p.element);
      const pulse = 0.45 + Math.sin(state.time * 2.6 + i) * 0.3;

      ctx.save();
      if (p.orientation === 'horizontal') {
        const halfW = p.rect.w / 2;
        const slide = Math.round(openRatio * (halfW + 6));
        const slabW = Math.max(0, halfW - slide);
        if (slabW > 0) {
          // Left & right massive ancient stone doors sliding apart
          ctx.fillStyle = '#12151d';
          ctx.fillRect(rx, ry, slabW, p.rect.h);
          ctx.fillRect(rx + p.rect.w - slabW, ry, slabW, p.rect.h);
          ctx.fillStyle = '#2d3342';
          ctx.fillRect(rx + 2, ry + 2, Math.max(0, slabW - 4), p.rect.h - 4);
          ctx.fillRect(rx + p.rect.w - slabW + 2, ry + 2, Math.max(0, slabW - 4), p.rect.h - 4);
          // Carved elemental seal sigils
          ctx.fillStyle = accent;
          ctx.globalAlpha = pulse * (1 - openRatio * 0.6);
          ctx.fillRect(rx + slabW - 5, ry + 5, 3, p.rect.h - 10);
          ctx.fillRect(rx + p.rect.w - slabW + 2, ry + 5, 3, p.rect.h - 10);
        }
      } else {
        const halfH = p.rect.h / 2;
        const slide = Math.round(openRatio * (halfH + 6));
        const slabH = Math.max(0, halfH - slide);
        if (slabH > 0) {
          ctx.fillStyle = '#12151d';
          ctx.fillRect(rx, ry, p.rect.w, slabH);
          ctx.fillRect(rx, ry + p.rect.h - slabH, p.rect.w, slabH);
          ctx.fillStyle = '#2d3342';
          ctx.fillRect(rx + 2, ry + 2, p.rect.w - 4, Math.max(0, slabH - 4));
          ctx.fillRect(rx + 2, ry + p.rect.h - slabH + 2, p.rect.w - 4, Math.max(0, slabH - 4));
          ctx.fillStyle = accent;
          ctx.globalAlpha = pulse * (1 - openRatio * 0.6);
          ctx.fillRect(rx + 5, ry + slabH - 5, p.rect.w - 10, 3);
          ctx.fillRect(rx + 5, ry + p.rect.h - slabH + 2, p.rect.w - 10, 3);
        }
      }
      ctx.restore();
    }
  }

  private drawMemorialMonument(
    ctx: CanvasRenderingContext2D,
    m: GameState['memorials'][number],
    rx: number,
    ry: number,
    state: GameState
  ): void {
    const isNear = Math.hypot(state.player.x - m.x, state.player.y - m.y) < 46;
    drawMemorialMonument16(ctx, m.bossId, rx, ry, m.emergeProgress, isNear, state.time);
  }

  private drawArrow(
    ctx: CanvasRenderingContext2D,
    arrow: Arrow,
    camX: number,
    camY: number,
    time: number
  ): void {
    if (arrow.state === 'held' || arrow.state === 'charging') return;

    // Motion trail
    for (let i = 0; i < arrow.trail.length; i++) {
      const tr = arrow.trail[i];
      ctx.globalAlpha = tr.alpha * 0.65;
      ctx.fillStyle = arrow.state === 'returning' ? '#fff0b3' : '#e6c373';
      ctx.fillRect(Math.round(tr.x - camX), Math.round(tr.y - camY), 2, 2);
    }
    ctx.globalAlpha = 1;

    const x = arrow.x - camX;
    const y = arrow.y - camY;

    // Crisp beacon pulse + floating diamond marker when embedded so player never loses sight of their single arrow
    if (arrow.state === 'stuck') {
      const wave = 0.5 + 0.5 * Math.sin(time * 6.5);
      const r = 5 + wave * 3.2;
      ctx.strokeStyle = '#ffe599';
      ctx.globalAlpha = 0.38 + wave * 0.34;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle bobbing golden diamond above the embedded arrow
      const bob = Math.sin(time * 5.2) * 1.6;
      const my = Math.round(y - 10 + bob);
      const mx = Math.round(x);
      ctx.fillStyle = '#fff1b8';
      ctx.globalAlpha = 0.72 + wave * 0.24;
      ctx.fillRect(mx - 1, my - 2, 2, 1);
      ctx.fillRect(mx - 2, my - 1, 4, 2);
      ctx.fillRect(mx - 1, my + 1, 2, 1);
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(arrow.angle);
    // Shaft
    ctx.fillStyle = '#181414';
    ctx.fillRect(-7, -1.5, 13, 3);
    ctx.fillStyle = '#d9c391';
    ctx.fillRect(-6, -0.5, 11, 1);
    // Glowing arrowhead
    ctx.fillStyle = arrow.state === 'returning' ? '#ffffff' : '#ffe599';
    ctx.fillRect(4, -1.5, 3, 3);
    // Fletching
    ctx.fillStyle = '#e04f5f';
    ctx.fillRect(-7, -2, 2, 4);
    ctx.restore();
  }

  private drawHazardsFloor(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    camX: number,
    camY: number
  ): void {
    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      const hx = h.x - camX;
      const hy = h.y - camY;
      if (hx < -250 || hx > VIRTUAL_WIDTH + 250 || hy < -250 || hy > VIRTUAL_HEIGHT + 250) continue;

      if (h.phase === 'telegraph') {
        const progress = 1 - Math.max(0, h.telegraphTimer / Math.max(h.telegraphDuration, 0.01));
        if (
          h.kind === 'shockwave' ||
          h.kind === 'geyser' ||
          h.kind === 'ember_fissure' ||
          h.kind === 'stone_pillar' ||
          h.kind === 'root_spike' ||
          h.kind === 'thorn_bloom' ||
          h.kind === 'poison_pool' ||
          h.kind === 'cinder_ring' ||
          h.kind === 'lava_pool' ||
          h.kind === 'water_clone'
        ) {
          ctx.strokeStyle = h.color;
          ctx.globalAlpha = 0.35 + progress * 0.55;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(hx, hy, h.maxRadius, h.maxRadius * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = h.color;
          ctx.globalAlpha = 0.1 + progress * 0.25;
          ctx.beginPath();
          ctx.ellipse(hx, hy, h.maxRadius * progress, h.maxRadius * 0.78 * progress, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (h.kind === 'sword_arc' || h.kind === 'heat_beam') {
          ctx.fillStyle = h.color;
          ctx.globalAlpha = 0.14 + progress * 0.28;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.arc(hx, hy, h.radius, h.angle - h.arcSpread, h.angle + h.arcSpread);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = h.secondaryColor ?? '#ffdf7e';
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1;
          ctx.stroke();
          // Sweep direction cue for rotating heat beams so players immediately read sweep rotation
          if (h.kind === 'heat_beam' && h.sweepRate) {
            const dirSign = Math.sign(h.sweepRate);
            const cueR = Math.min(h.radius * 0.58, 124);
            const tipA = h.angle + dirSign * (h.arcSpread + 0.18 + progress * 0.14);
            const startA = h.angle + dirSign * (h.arcSpread + 0.03);
            ctx.strokeStyle = h.secondaryColor ?? '#fff2b3';
            ctx.globalAlpha = 0.45 + progress * 0.45;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(hx, hy, cueR, Math.min(startA, tipA), Math.max(startA, tipA));
            ctx.stroke();
            const ax = hx + Math.cos(tipA) * cueR;
            const ay = hy + Math.sin(tipA) * cueR;
            const tang = tipA + (dirSign > 0 ? Math.PI / 2 : -Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax - Math.cos(tang - 0.5) * 6, ay - Math.sin(tang - 0.5) * 6);
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax - Math.cos(tang + 0.5) * 6, ay - Math.sin(tang + 0.5) * 6);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (h.kind === 'tide_ring') {
          // Expanding-origin shockwave warning ring so players see every ring before it bursts
          const warnR = Math.max(10, h.radius) + progress * 24;
          ctx.save();
          ctx.strokeStyle = h.color;
          ctx.globalAlpha = 0.35 + progress * 0.58;
          ctx.lineWidth = 1.6 + progress * 1.4;
          ctx.beginPath();
          ctx.arc(hx, hy, warnR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = h.secondaryColor ?? '#ffffff';
          ctx.globalAlpha = 0.28 + progress * 0.42;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(hx, hy, Math.max(8, h.radius), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (
          h.kind === 'rock' ||
          h.kind === 'spirit_orb' ||
          h.kind === 'fire_wave' ||
          h.kind === 'crystal_shard' ||
          h.kind === 'tidal_wall'
        ) {
          // Glowing charge node + crisp launch aim tick so telegraphed volleys are always readable
          const aimLen = (h.kind === 'tidal_wall' ? 38 : 26) * (0.45 + 0.55 * progress);
          const nodeR = (h.kind === 'tidal_wall' ? 8 : 5) * (0.55 + 0.45 * progress);
          ctx.save();
          ctx.strokeStyle = h.secondaryColor ?? h.color;
          ctx.globalAlpha = 0.3 + progress * 0.55;
          ctx.lineWidth = h.kind === 'tidal_wall' ? 2.2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + Math.cos(h.angle) * aimLen, hy + Math.sin(h.angle) * aimLen);
          ctx.stroke();
          ctx.fillStyle = h.color;
          ctx.globalAlpha = 0.38 + progress * 0.52;
          ctx.beginPath();
          ctx.arc(hx, hy, nodeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = h.secondaryColor ?? '#ffffff';
          ctx.globalAlpha = 0.55 + progress * 0.4;
          ctx.beginPath();
          ctx.arc(hx, hy, Math.max(2, nodeR * 0.45), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (h.kind === 'delayed_bomb') {
          // Pulsing volcanic bomb sitting on the floor with accelerating detonation telegraph
          const pulse = 0.5 + 0.5 * Math.sin(state.time * (8 + progress * 20));
          ctx.strokeStyle = '#ff9e44';
          ctx.globalAlpha = 0.35 + progress * 0.6;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(hx, hy, h.maxRadius, h.maxRadius * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ff5226';
          ctx.globalAlpha = 0.1 + progress * 0.28;
          ctx.beginPath();
          ctx.ellipse(hx, hy, h.maxRadius * progress, h.maxRadius * 0.78 * progress, 0, 0, Math.PI * 2);
          ctx.fill();
          // Glowing ember core orb on ground
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#291210';
          ctx.beginPath();
          ctx.arc(hx, hy - 2, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pulse > 0.5 ? '#ffdd7e' : '#ff6b2b';
          ctx.beginPath();
          ctx.arc(hx, hy - 2, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(hx - 1), Math.round(hy - 3), 2, 2);
        } else if (h.kind === 'flood_surge') {
          // Arena-wide rising flood warning with clearly glowing Safe-Zone Island!
          const safeX = (h.targetX ?? h.x) - camX;
          const safeY = (h.targetY ?? h.y) - camY;
          const safeR = Math.max(28, h.innerRadius || 44);
          ctx.save();
          // Outer rising water warning veil (excluding safe island via evenodd)
          ctx.fillStyle = '#1b5d85';
          ctx.globalAlpha = 0.12 + progress * 0.24;
          ctx.beginPath();
          ctx.arc(hx, hy, h.maxRadius, 0, Math.PI * 2);
          ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2, true);
          ctx.fill('evenodd');

          // Brightly illuminated Safe Island Sanctuary ring
          const ringPulse = 0.7 + 0.3 * Math.sin(state.time * 10);
          ctx.fillStyle = 'rgba(255, 232, 163, 0.14)';
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffe599';
          ctx.globalAlpha = ringPulse;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#8ef5ff';
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(safeX, safeY, safeR - 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (h.kind === 'tentacle') {
          ctx.strokeStyle = h.secondaryColor ?? h.color;
          ctx.globalAlpha = 0.4 + progress * 0.4;
          ctx.beginPath();
          ctx.ellipse(hx, hy, 14, 9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      } else if (h.kind === 'flood_surge') {
        const progress = h.activeTimer / Math.max(h.activeDuration, 0.01);
        const fade = progress > 0.8 ? (1 - progress) * 5 : 1;
        const safeX = (h.targetX ?? h.x) - camX;
        const safeY = (h.targetY ?? h.y) - camY;
        const safeR = Math.max(28, h.innerRadius || 44);
        ctx.save();
        // Sweeping deep-sea surge covering arena EXCEPT the safe island
        ctx.fillStyle = '#154e75';
        ctx.globalAlpha = 0.62 * fade;
        ctx.beginPath();
        ctx.arc(hx, hy, h.maxRadius, 0, Math.PI * 2);
        ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        // Foaming crest ring around the safe island
        ctx.strokeStyle = '#c8f8ff';
        ctx.globalAlpha = 0.9 * fade;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(safeX, safeY, safeR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe599';
        ctx.globalAlpha = 0.72 * fade;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(safeX, safeY, safeR - 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'tide_ring') {
        const progress = h.activeTimer / Math.max(h.activeDuration, 0.01);
        const r = h.radius + (h.maxRadius - h.radius) * progress;
        ctx.strokeStyle = h.color;
        ctx.globalAlpha = 1 - progress * 0.65;
        ctx.lineWidth = 6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (h.kind === 'poison_pool' || h.kind === 'lava_pool') {
        const progress = h.activeTimer / Math.max(h.activeDuration, 0.01);
        const fade = progress > 0.8 ? (1 - progress) * 5 : 1;
        ctx.save();
        ctx.globalAlpha = 0.78 * fade;
        ctx.fillStyle = h.secondaryColor ?? '#254f2a';
        ctx.beginPath();
        ctx.ellipse(hx, hy, h.maxRadius, h.maxRadius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.ellipse(hx, hy, h.maxRadius * 0.75, h.maxRadius * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawHazardsAir(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    camX: number,
    camY: number
  ): void {
    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      if (h.phase !== 'active') continue;
      const hx = h.x - camX;
      const hy = h.y - camY;
      const progress = h.activeTimer / Math.max(h.activeDuration, 0.01);

      if (h.kind === 'rock') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 8, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#181e26';
        ctx.fillRect(Math.round(hx - 7), Math.round(hy - 7), 14, 14);
        ctx.fillStyle = '#4f5d6b';
        ctx.fillRect(Math.round(hx - 5), Math.round(hy - 5), 10, 10);
        ctx.fillStyle = '#758796';
        ctx.fillRect(Math.round(hx - 5), Math.round(hy - 5), 9, 2);
        ctx.fillStyle = h.secondaryColor ?? '#62e0f5';
        ctx.fillRect(Math.round(hx - 2), Math.round(hy - 2), 4, 4);
      } else if (h.kind === 'spirit_orb' || h.kind === 'crystal_shard') {
        ctx.fillStyle = h.color;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(hx, hy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.arc(hx, hy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'tidal_wall') {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(h.angle);
        ctx.fillStyle = '#1a4c70';
        ctx.fillRect(-10, -22, 18, 44);
        ctx.fillStyle = '#5bb5e8';
        ctx.fillRect(-6, -20, 12, 40);
        ctx.fillStyle = '#e8fbff';
        ctx.fillRect(2, -18, 4, 36);
        ctx.restore();
      } else if (h.kind === 'fire_wave') {
        ctx.fillStyle = 'rgba(255,96,38,0.32)';
        ctx.beginPath();
        ctx.arc(hx, hy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff6026';
        ctx.beginPath();
        ctx.arc(hx, hy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffdf7e';
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'stone_pillar') {
        const rise = Math.min(1, progress * 6);
        const fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
        const ph = Math.round(30 * rise);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#1d1b1a';
        ctx.fillRect(Math.round(hx - 11), Math.round(hy - ph), 22, ph + 6);
        ctx.fillStyle = '#524942';
        ctx.fillRect(Math.round(hx - 9), Math.round(hy - ph + 2), 18, Math.max(0, ph + 2));
        ctx.fillStyle = '#e0ad48';
        ctx.fillRect(Math.round(hx - 2), Math.round(hy - ph + 6), 4, Math.max(0, ph - 8));
        ctx.restore();
      } else if (h.kind === 'root_spike' || h.kind === 'thorn_bloom') {
        const hSp = Math.round(30 * Math.sin(Math.min(1, progress * 1.15) * Math.PI));
        ctx.fillStyle = h.secondaryColor ?? '#3f3429';
        ctx.fillRect(Math.round(hx - 8), Math.round(hy - hSp), 16, hSp + 4);
        ctx.fillStyle = h.color;
        ctx.fillRect(Math.round(hx - 4), Math.round(hy - hSp - 4), 8, hSp + 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(hx - 1), Math.round(hy - hSp - 2), 2, Math.max(2, Math.round(hSp * 0.5)));
      } else if (h.kind === 'geyser' || h.kind === 'ember_fissure' || h.kind === 'shockwave' || h.kind === 'cinder_ring' || h.kind === 'water_clone' || h.kind === 'delayed_bomb') {
        const height = (h.kind === 'delayed_bomb' ? 54 : 44) * Math.sin(Math.min(1, progress * 1.1) * Math.PI);
        ctx.fillStyle = h.color;
        ctx.globalAlpha = 0.85 * (1 - progress * 0.58);
        ctx.beginPath();
        ctx.ellipse(hx, hy, h.maxRadius * 0.88, h.maxRadius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(hx - h.maxRadius * 0.45, hy - height, h.maxRadius * 0.9, height);
        ctx.fillStyle = h.secondaryColor ?? '#ffffff';
        ctx.fillRect(hx - h.maxRadius * 0.2, hy - height, h.maxRadius * 0.4, height);
        ctx.globalAlpha = 1;
      } else if (h.kind === 'sword_arc' || h.kind === 'heat_beam') {
        ctx.fillStyle = h.color;
        ctx.globalAlpha = 0.48 * (1 - progress);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.arc(hx, hy, h.radius + 3, h.angle - h.arcSpread, h.angle + h.arcSpread);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = h.secondaryColor ?? '#ffdf7e';
        ctx.globalAlpha = 0.92 * (1 - progress);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.arc(hx, hy, h.radius, h.angle - h.arcSpread, h.angle + h.arcSpread);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (h.kind === 'tentacle') {
        const len = h.maxRadius * Math.sin(progress * Math.PI);
        const tx = hx - Math.cos(h.angle) * len * 0.65;
        const ty = hy - Math.sin(h.angle) * len * 0.65;
        ctx.strokeStyle = '#0f2536';
        ctx.lineWidth = 16;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.strokeStyle = '#25506e';
        ctx.lineWidth = 11;
        ctx.stroke();
        ctx.strokeStyle = '#73ccf0';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
  }

  private drawFloorMosaics(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    camX: number,
    camY: number
  ): void {
    // 1. Sanctuary Hub Monumental Eclipse Circle + 4 Directional Seal Runes
    const sx = Math.round(SANCTUARY_CENTER.x - camX);
    const sy = Math.round(SANCTUARY_CENTER.y - camY);
    if (sx > -120 && sx < VIRTUAL_WIDTH + 120 && sy > -120 && sy < VIRTUAL_HEIGHT + 120) {
      ctx.save();
      ctx.strokeStyle = 'rgba(230, 195, 115, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 56, 46, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(230, 195, 115, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 66, 54, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle inlaid compass chevrons leading to the 4 ancient realms
      const dirs: Array<{ dx: number; dy: number; id: keyof GameState['bosses']; col: string }> = [
        { dx: 0, dy: -1, id: 'guardian', col: '#62e0f5' },
        { dx: -1, dy: 0, id: 'stag', col: '#76e6c1' },
        { dx: 1, dy: 0, id: 'king', col: '#ff6e7f' },
        { dx: 0, dy: 1, id: 'colossus', col: '#ff9e44' },
      ];
      for (const d of dirs) {
        const lit = state.defeatedBosses.includes(d.id);
        const mx = sx + d.dx * 78;
        const my = sy + d.dy * 64;
        ctx.fillStyle = lit ? d.col : 'rgba(214, 195, 156, 0.26)';
        ctx.fillRect(Math.round(mx - 2), Math.round(my - 2), 4, 4);
        ctx.strokeStyle = d.col;
        ctx.globalAlpha = lit ? 0.8 : 0.3;
        ctx.beginPath();
        ctx.moveTo(sx + d.dx * 48, sy + d.dy * 40);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // 2. Boss Arena Floor Circles
    const arenaCircles: Array<{ id: keyof GameState['bosses']; col: string; rx: number; ry: number }> = [
      { id: 'guardian', col: 'rgba(98,224,245,0.22)', rx: 72, ry: 58 },
      { id: 'stag', col: 'rgba(118,230,193,0.22)', rx: 64, ry: 54 },
      { id: 'colossus', col: 'rgba(255,127,63,0.24)', rx: 78, ry: 60 },
    ];
    for (const a of arenaCircles) {
      const c = ARENAS[a.id].center;
      const ax = Math.round(c.x - camX);
      const ay = Math.round(c.y - camY);
      if (ax < -110 || ax > VIRTUAL_WIDTH + 110 || ay < -110 || ay > VIRTUAL_HEIGHT + 110) continue;
      ctx.save();
      ctx.strokeStyle = a.col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(ax, ay, a.rx, a.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(ax, ay, a.rx * 0.6, a.ry * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLighting(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    world: WorldData,
    camX: number,
    camY: number
  ): void {
    const lctx = this.lctx;
    const pal = BIOME_PALETTES[state.currentBiome];

    const allDrained =
      !state.bossRush.active &&
      !state.bossRush.completed &&
      !state.bossRush.inTemple &&
      state.defeatedBosses.length >= 12;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    lctx.fillStyle = allDrained ? 'rgba(6, 7, 13, 0.52)' : pal.fogTint;
    lctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    if (state.activeBossId && !state.bosses[state.activeBossId].dying) {
      lctx.fillStyle = 'rgba(4, 6, 12, 0.22)';
      lctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }
    lctx.drawImage(this.vigOverlay, 0, 0);

    lctx.globalCompositeOperation = 'destination-out';
    const punchLight = (wx: number, wy: number, r: number) => {
      const lx = Math.round(wx - camX - r);
      const ly = Math.round(wy - camY - r);
      const d = r * 2;
      if (lx > VIRTUAL_WIDTH || ly > VIRTUAL_HEIGHT || lx + d < 0 || ly + d < 0) return;
      lctx.drawImage(this.lightPunchStamp, lx, ly, d, d);
    };

    punchLight(state.player.x, state.player.y - 6, allDrained ? 74 : 86);
    if (state.arrow.state !== 'held') {
      punchLight(state.arrow.x, state.arrow.y, state.arrow.state === 'returning' ? 56 : 46);
    }

    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (
        p.kind !== 'brazier' &&
        p.kind !== 'lantern' &&
        p.kind !== 'crystal' &&
        p.kind !== 'shrine_altar' &&
        p.kind !== 'sarcophagus' &&
        p.kind !== 'origin_monument' &&
        p.kind !== 'wall_relief' &&
        p.kind !== 'lore_stone' &&
        p.kind !== 'element_monument' &&
        p.kind !== 'ancient_throne' &&
        p.kind !== 'resonance_bell' &&
        p.kind !== 'memory_journal' &&
        p.kind !== 'boss_rush_altar' &&
        p.kind !== 'training_dummy'
      ) {
        continue;
      }
      if (
        p.kind === 'boss_rush_altar' &&
        !state.endingCompleted &&
        !state.postGameUnlocked &&
        !state.bossRush.inTemple
      ) {
        continue;
      }
      const px = p.x - camX;
      const py = p.y - 10 - camY;
      if (px < -130 || px > VIRTUAL_WIDTH + 130 || py < -130 || py > VIRTUAL_HEIGHT + 130) continue;
      const flick =
        p.kind === 'brazier' || p.kind === 'boss_rush_altar'
          ? 1 + Math.sin(state.time * 8.2 + hash2D(i, 1) * 14) * 0.065 + Math.sin(state.time * 19.3 + i) * 0.025
          : 1 + Math.sin(state.time * 3.1 + hash2D(i, 2) * 8) * 0.03;
      const baseR =
        p.kind === 'ancient_throne'
          ? 124
          : p.kind === 'shrine_altar' || p.kind === 'sarcophagus'
            ? allDrained ? 72 : 128
            : p.kind === 'element_monument'
              ? allDrained ? 34 : 80
              : p.kind === 'origin_monument' || p.kind === 'wall_relief'
                ? 54
                : p.kind === 'resonance_bell'
                  ? 44 + (state.bellPulses[p.id] ?? 0) * 34
                  : p.kind === 'training_dummy'
                    ? 46 + (state.trainingDummyHitTimer > 0 ? 34 : 0)
                    : p.kind === 'boss_rush_altar'
                      ? 66
                      : p.kind === 'memory_journal'
                        ? 52
                        : p.kind === 'lore_stone'
                          ? 46
                          : p.kind === 'brazier'
                            ? allDrained ? 40 : 74
                            : 62;
      punchLight(p.x, p.y - 10, baseR * flick);
    }

    if (state.activeBossId) {
      const b = state.bosses[state.activeBossId];
      if (!b.defeated) {
        punchLight(b.x, b.y, b.weakExposed ? 136 : 96);
      }
    }

    if (state.tutorial.active && state.tutorial.sentinel.alive) {
      const s = state.tutorial.sentinel;
      punchLight(s.x, s.y - 6, s.coreOpen ? 128 : 88);
    }

    for (let i = 0; i < state.memorials.length; i++) {
      const m = state.memorials[i];
      if (m.emergeProgress > 0.1) {
        punchLight(m.x, m.y - 12, 72 * m.emergeProgress);
      }
    }

    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      if (h.phase === 'active') {
        punchLight(h.x, h.y, Math.min(72, Math.max(36, h.maxRadius * 1.1)));
      }
    }

    ctx.drawImage(this.lightBuffer, 0, 0);

    // Subtle additive light shafts & dynamic magic/torch bounce glows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const shaftColor =
      state.currentBiome === 'temple'
        ? 'rgba(98, 224, 245, 0.032)'
        : state.currentBiome === 'forest'
          ? 'rgba(118, 230, 193, 0.032)'
          : state.currentBiome === 'ashen'
            ? 'rgba(255, 130, 60, 0.038)'
            : 'rgba(230, 195, 115, 0.032)';
    const drift = Math.sin(state.time * 0.35) * 6;
    ctx.fillStyle = shaftColor;
    ctx.beginPath();
    ctx.moveTo(148 + drift, 0);
    ctx.lineTo(256 + drift, 0);
    ctx.lineTo(362 + drift, VIRTUAL_HEIGHT);
    ctx.lineTo(202 + drift, VIRTUAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Secondary narrow eclipse sunbeam
    ctx.beginPath();
    ctx.moveTo(286 - drift * 0.6, 0);
    ctx.lineTo(324 - drift * 0.6, 0);
    ctx.lineTo(418 - drift * 0.6, VIRTUAL_HEIGHT);
    ctx.lineTo(356 - drift * 0.6, VIRTUAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Flickering torch & crystal additive bounce blooms
    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (
        p.kind !== 'brazier' &&
        p.kind !== 'crystal' &&
        p.kind !== 'lantern' &&
        p.kind !== 'shrine_altar' &&
        p.kind !== 'sarcophagus' &&
        p.kind !== 'lore_stone'
      ) {
        continue;
      }
      const flick = p.kind === 'brazier' ? 1 + Math.sin(state.time * 9 + i * 1.7) * 0.08 : 1;
      const r = (p.kind === 'shrine_altar' || p.kind === 'sarcophagus' ? 54 : p.kind === 'lore_stone' ? 24 : p.kind === 'brazier' ? 38 : 30) * flick;
      const lx = Math.round(p.x - camX - r);
      const ly = Math.round(p.y - 12 - camY - r);
      if (lx > VIRTUAL_WIDTH || ly > VIRTUAL_HEIGHT || lx + r * 2 < 0 || ly + r * 2 < 0) continue;
      const stamp =
        p.kind === 'crystal' || p.kind === 'lantern' || p.biome === 'temple'
          ? this.glowCyanStamp
          : p.biome === 'forest'
            ? this.glowEmeraldStamp
            : p.biome === 'ashen'
              ? this.glowCrimsonStamp
              : this.glowAmberStamp;
      ctx.drawImage(stamp, lx, ly, r * 2, r * 2);
    }

    // Dynamic glow on active arrow when flying/charging/returning
    if (state.arrow.state === 'flying' || state.arrow.state === 'returning') {
      const r = 18;
      ctx.drawImage(
        this.glowWhiteStamp,
        Math.round(state.arrow.x - camX - r),
        Math.round(state.arrow.y - camY - r),
        r * 2,
        r * 2
      );
    }

    // Dynamic subtle elemental illumination anchored to the exact exposed weak point
    if (state.activeBossId) {
      const b = state.bosses[state.activeBossId];
      if (!b.defeated && !b.dying && !b.shieldActive && b.weakExposeAmount > 0.1) {
        const weak = resolveBossWeakPointWorld(b);
        const r = Math.round(
          (weak.radius + 14) * b.weakExposeAmount * (0.9 + 0.1 * Math.sin(state.time * 9))
        );
        const bias = weak.directional ? 6 * b.weakExposeAmount : 0;
        const gx = weak.x + Math.cos(weak.openAngle) * bias - camX;
        const gy = weak.y + Math.sin(weak.openAngle) * bias - camY;
        const stamp =
          b.element === 'earth'
            ? this.glowAmberStamp
            : b.element === 'nature'
              ? this.glowEmeraldStamp
              : b.element === 'water'
                ? b.id === 'king'
                  ? this.glowCrimsonStamp
                  : this.glowCyanStamp
                : this.glowAmberStamp;
        ctx.save();
        ctx.globalAlpha = 0.4 * b.weakExposeAmount;
        ctx.drawImage(stamp, Math.round(gx - r), Math.round(gy - r), r * 2, r * 2);
        ctx.restore();
      }
    }

    // Glows for permanent boss memorial altars
    for (let i = 0; i < state.memorials.length; i++) {
      const m = state.memorials[i];
      if (m.emergeProgress < 0.15) continue;
      const r = Math.round(44 * m.emergeProgress * (0.9 + 0.1 * Math.sin(state.time * 2.5 + i)));
      const memElement = state.bosses[m.bossId]?.element;
      const stamp =
        memElement === 'earth'
          ? this.glowAmberStamp
          : memElement === 'nature'
            ? this.glowEmeraldStamp
            : memElement === 'water'
              ? this.glowCyanStamp
              : this.glowCrimsonStamp;
      ctx.drawImage(stamp, Math.round(m.x - camX - r), Math.round(m.y - 16 - camY - r), r * 2, r * 2);
    }

    // Glows for active magical/fire hazards
    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      if (h.phase !== 'active') continue;
      const r = h.kind === 'spirit_orb' ? 22 : h.kind === 'fire_wave' ? 30 : h.kind === 'ember_fissure' ? 34 : 0;
      if (r === 0) continue;
      const stamp = h.kind === 'spirit_orb' ? this.glowEmeraldStamp : this.glowCrimsonStamp;
      ctx.drawImage(stamp, Math.round(h.x - camX - r), Math.round(h.y - camY - r), r * 2, r * 2);
    }

    ctx.restore();
  }

  private drawGuidingLight(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    camX: number,
    camY: number
  ): void {
    if (state.bossRush.active || state.bossRush.completed || state.bossRush.inTemple) return;
    const gl = state.guidingLight;
    if (!gl.active || gl.alpha <= 0.02) return;

    const gx = Math.round(gl.x - camX);
    const gy = Math.round(gl.y - 10 - camY);
    if (gx < -60 || gx > VIRTUAL_WIDTH + 60 || gy < -60 || gy > VIRTUAL_HEIGHT + 60) return;

    ctx.save();

    // 1. Delicate trailing golden ribbon along recent path
    if (gl.trail.length > 1) {
      for (let i = 1; i < gl.trail.length; i++) {
        const p0 = gl.trail[i - 1];
        const p1 = gl.trail[i];
        const ratio = i / gl.trail.length;
        ctx.strokeStyle = '#f5d27a';
        ctx.globalAlpha = Math.max(0, p1.alpha * gl.alpha * 0.65);
        ctx.lineWidth = 0.8 + ratio * 1.6;
        ctx.beginPath();
        ctx.moveTo(p0.x - camX, p0.y - 10 - camY);
        ctx.lineTo(p1.x - camX, p1.y - 10 - camY);
        ctx.stroke();
      }
    }

    // 2. Soft luminous radial halo
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.88 + 0.14 * Math.sin(state.time * 4.2);
    const haloR = Math.round(28 * pulse);
    ctx.globalAlpha = gl.alpha * 0.85;
    ctx.drawImage(this.glowAmberStamp, gx - haloR, gy - haloR, haloR * 2, haloR * 2);
    const innerR = Math.round(14 * pulse);
    ctx.globalAlpha = gl.alpha * 0.9;
    ctx.drawImage(this.glowWhiteStamp, gx - innerR, gy - innerR, innerR * 2, innerR * 2);

    // 3. Crisp golden pixel-art wisp core + 3 tiny orbiting golden motes
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = gl.alpha;
    ctx.fillStyle = '#f0c465';
    ctx.fillRect(gx - 3, gy - 1, 6, 2);
    ctx.fillRect(gx - 1, gy - 3, 2, 6);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(gx - 2, gy - 2, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 1, gy - 1, 2, 2);

    for (let m = 0; m < 3; m++) {
      const a = state.time * 2.6 + (m * Math.PI * 2) / 3;
      const mx = Math.round(gx + Math.cos(a) * (6 + m * 1.5));
      const my = Math.round(gy + Math.sin(a) * (4.5 + m));
      ctx.globalAlpha = gl.alpha * (0.45 + 0.35 * Math.sin(state.time * 5 + m * 2));
      ctx.fillStyle = m === 0 ? '#ffffff' : '#ffe599';
      ctx.fillRect(mx, my, 1, 1);
    }

    ctx.restore();
  }

  private drawOffscreenArrowIndicator(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    camX: number,
    camY: number
  ): void {
    const a = state.arrow;
    if (a.state !== 'stuck' && a.state !== 'flying' && a.state !== 'returning') return;
    const ax = a.x - camX;
    const ay = a.y - camY;
    const pad = 10;
    if (ax >= pad && ax <= VIRTUAL_WIDTH - pad && ay >= pad && ay <= VIRTUAL_HEIGHT - pad) {
      return;
    }

    const cx = VIRTUAL_WIDTH / 2;
    const cy = VIRTUAL_HEIGHT / 2;
    const dx = ax - cx;
    const dy = ay - cy;
    const angle = Math.atan2(dy, dx);

    const edgeMargin = 14;
    const halfW = VIRTUAL_WIDTH / 2 - edgeMargin;
    const halfH = VIRTUAL_HEIGHT / 2 - edgeMargin;
    const scaleX = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Infinity;
    const scaleY = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Infinity;
    const scale = Math.min(scaleX, scaleY);
    const ix = cx + dx * scale;
    const iy = cy + dy * scale;

    const pulse = 0.72 + 0.28 * Math.sin(state.time * 7.5);
    ctx.save();
    ctx.translate(Math.round(ix), Math.round(iy));
    ctx.rotate(angle);

    // Subtle dark halo for crisp contrast over bright or dark biome edges
    ctx.fillStyle = 'rgba(8, 10, 16, 0.78)';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -5.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 5.5);
    ctx.closePath();
    ctx.fill();

    // Crisp gilded arrowhead chevron pointing toward the arrow
    ctx.globalAlpha = pulse;
    ctx.fillStyle = a.state === 'returning' ? '#ffffff' : '#ffe599';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-3, -4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#c94b5a';
    ctx.fillRect(-4, -1, 2, 2);
    ctx.restore();
  }

  private drawTutorialSentinel(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    sx: number,
    sy: number
  ): void {
    const s = state.tutorial.sentinel;
    const t = state.time;
    const hitAmt = Math.min(1, s.hitFlashTimer / 0.34);
    const hover = Math.sin(t * 3.1) * 2.4;
    const recoilX = hitAmt > 0 ? Math.sin(t * 52) * hitAmt * 2.5 : 0;
    const cx = Math.round(sx + recoilX);
    const cy = Math.round(sy + hover);

    ctx.save();

    // Subtle diegetic ground shadow
    ctx.fillStyle = 'rgba(6, 9, 14, 0.56)';
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 4), 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diegetic golden target ring when player is learning to shoot or fighting
    if (s.coreOpen && (state.tutorial.step === 'shoot' || state.tutorial.step === 'combat')) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      ctx.strokeStyle = state.tutorial.step === 'combat' ? '#f2a84b' : '#ffe599';
      ctx.globalAlpha = 0.35 + pulse * 0.4;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), Math.round(sy + 3), 18 + pulse * 3, 9 + pulse * 1.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Orbiting carved stone rune plates around the sentinel
    for (let i = 0; i < 3; i++) {
      const ang = t * 1.8 + (i * Math.PI * 2) / 3;
      const ox = Math.round(cx + Math.cos(ang) * 17);
      const oy = Math.round(cy - 10 + Math.sin(ang) * 6);
      ctx.fillStyle = hitAmt > 0.2 ? '#fff4cc' : '#26303b';
      ctx.fillRect(ox - 2, oy - 3, 4, 6);
      ctx.fillStyle = s.coreOpen ? '#e6c373' : '#6c7c88';
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }

    // Obsidian & bronze armored torso
    ctx.fillStyle = hitAmt > 0.25 ? '#ffffff' : '#182028';
    ctx.fillRect(cx - 10, cy - 22, 20, 20);
    ctx.fillStyle = hitAmt > 0.25 ? '#fff3cc' : '#2f3b47';
    ctx.fillRect(cx - 9, cy - 21, 18, 17);
    ctx.fillStyle = hitAmt > 0.25 ? '#ffe599' : '#4a5a68';
    ctx.fillRect(cx - 8, cy - 21, 4, 15);

    // Bronze eclipse pauldrons & horned crown
    ctx.fillStyle = hitAmt > 0.2 ? '#fff4cc' : '#8a6d3b';
    ctx.fillRect(cx - 13, cy - 20, 4, 9);
    ctx.fillRect(cx + 9, cy - 20, 4, 9);
    ctx.fillStyle = hitAmt > 0.2 ? '#ffffff' : '#c9a050';
    ctx.fillRect(cx - 13, cy - 20, 4, 2);
    ctx.fillRect(cx + 9, cy - 20, 4, 2);
    // Crown crest
    ctx.fillStyle = hitAmt > 0.2 ? '#ffffff' : '#3a4754';
    ctx.fillRect(cx - 7, cy - 26, 14, 5);
    ctx.fillRect(cx - 8, cy - 28, 3, 4);
    ctx.fillRect(cx + 5, cy - 28, 3, 4);
    ctx.fillStyle = '#e6c373';
    ctx.fillRect(cx - 2, cy - 25, 4, 2);

    // Central recessed core cavity + pulsing golden weak-point diamond
    ctx.fillStyle = '#0d1118';
    ctx.fillRect(cx - 5, cy - 16, 10, 9);
    const coreGlow = 0.72 + Math.sin(t * 7.2) * 0.28;
    ctx.fillStyle = hitAmt > 0.15 ? '#ffffff' : s.coreOpen ? '#ffe599' : '#9aa8b6';
    ctx.globalAlpha = hitAmt > 0.15 ? 1 : coreGlow;
    ctx.fillRect(cx - 2, cy - 15, 4, 7);
    ctx.fillRect(cx - 3, cy - 13, 6, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 1, cy - 13, 2, 3);
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
