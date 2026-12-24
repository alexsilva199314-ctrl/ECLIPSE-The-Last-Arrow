import { drawEarthOrNatureBoss } from './art/BossArtEarthNature';
import { drawWaterOrFireBoss } from './art/BossArtWaterFire';
import { drawBossWeakPointOverlay } from './weakPoints';
import type { Arrow, BossEntity, Player } from './types';

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Redesigned 16-bit dark-fantasy protagonist sprite (Hyper Light Drifter / Blasphemous / Owlboy
 * inspired shading, layered traveler cloak, bone-ivory mantle, articulated boots, animated recurve
 * bow & crimson scarf). Preserves instant recognizability while elevating every frame.
 */
export function drawDetailedPlayer(
  ctx: CanvasRenderingContext2D,
  p: Player,
  arrow: Arrow,
  camX: number,
  camY: number,
  time: number
): void {
  const x = Math.round(p.x - camX);
  const y = Math.round(p.y - camY);

  // Soft contact shadow grounded under boots
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2.5, 8, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing multi-segment crimson scarf with dark silhouette backing & sunlit edge highlight
  if (p.scarfPoints.length > 1 && p.animState !== 'sitting') {
    ctx.strokeStyle = 'rgba(14, 7, 11, 0.78)';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < p.scarfPoints.length; i++) {
      const sp = p.scarfPoints[i];
      if (i === 0) ctx.moveTo(sp.x - camX, sp.y - camY + 0.6);
      else ctx.lineTo(sp.x - camX, sp.y - camY + 0.6);
    }
    ctx.stroke();

    ctx.strokeStyle = p.alive ? '#c43e4f' : '#57282e';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let i = 0; i < p.scarfPoints.length; i++) {
      const sp = p.scarfPoints[i];
      if (i === 0) ctx.moveTo(sp.x - camX, sp.y - camY);
      else ctx.lineTo(sp.x - camX, sp.y - camY);
    }
    ctx.stroke();

    if (p.alive) {
      ctx.strokeStyle = '#e87986';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i < Math.min(3, p.scarfPoints.length); i++) {
        const sp = p.scarfPoints[i];
        if (i === 0) ctx.moveTo(sp.x - camX, sp.y - camY - 0.5);
        else ctx.lineTo(sp.x - camX, sp.y - camY - 0.5);
      }
      ctx.stroke();
    }
  }

  // Magnetic golden recall ring while pulling the last arrow back
  if (p.alive && arrow.state === 'returning') {
    const pulse = 0.5 + 0.35 * Math.sin(time * 16);
    ctx.strokeStyle = `rgba(255, 229, 153, ${pulse})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y - 5, 11 + Math.sin(time * 12) * 2, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (!p.alive) {
    // Smooth dark-fantasy disappearance / dissolve animation over deathTimer (0 -> 0.95s)
    const dissolve = Math.max(0, 1 - p.deathTimer / 0.92);
    if (dissolve <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = dissolve;
    const sink = Math.round((1 - dissolve) * 5);
    px(ctx, x - 8, y - 3 + sink, 16, 7, '#0d1217');
    px(ctx, x - 7, y - 2 + sink, 14, 5, '#25383e');
    px(ctx, x - 5, y - 2 + sink, 8, 2, '#4a6870');
    px(ctx, x - 2, y - 1 + sink, 6, 2, '#9e3240');
    px(ctx, x + 3, y - 2 + sink, 4, 3, '#cfc5ae');
    // Rising dissolving shadow/ash wisps
    const lift = Math.round((1 - dissolve) * 18);
    ctx.fillStyle = '#e6d8bd';
    ctx.globalAlpha = dissolve * 0.7;
    ctx.fillRect(x - 5, y - 5 - lift, 2, 2);
    ctx.fillRect(x + 2, y - 8 - Math.round(lift * 1.2), 2, 2);
    ctx.fillRect(x - 1, y - 4 - Math.round(lift * 0.8), 1, 2);
    ctx.restore();
    return;
  }

  if (p.animState === 'sitting') {
    // Solemn seated silhouette on the Ancient Throne
    ctx.save();
    ctx.translate(x, y);
    px(ctx, -6, -11, 12, 11, '#0c1016');
    px(ctx, -5, -10, 10, 9, '#23383f');
    px(ctx, -4, -10, 4, 8, '#3b5b63');
    px(ctx, -5, -11, 10, 3, '#ded4bc');
    px(ctx, -1, -11, 2, 3, '#c43e4f');
    px(ctx, -4, -18, 8, 8, '#0c1016');
    px(ctx, -3, -17, 6, 6, '#2d474f');
    px(ctx, -2, -17, 4, 2, '#537b85');
    px(ctx, -2, -13, 4, 2, '#090c12');
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(p.squashX, p.squashY);

  const isMoving = p.animState === 'walk' || p.animState === 'run';
  const isRunning = p.animState === 'run';
  const bob = isMoving
    ? Math.round(Math.abs(Math.sin(p.walkCycle)) * (isRunning ? -2.6 : -1.7))
    : Math.round(Math.sin(time * 2.4) * 0.6);

  if (p.animState === 'roll') {
    // Elaborate 16-bit tucked dodge-roll with motion crescent & gold-rim flash
    ctx.strokeStyle = 'rgba(230, 214, 179, 0.58)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -6, 8.5, -Math.PI * 0.75, Math.PI * 0.65);
    ctx.stroke();

    ctx.rotate(time * 27 * (p.rollDirX >= 0 ? 1 : -1));
    ctx.fillStyle = '#0c1116';
    ctx.beginPath();
    ctx.arc(0, -6, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c464d';
    ctx.beginPath();
    ctx.arc(-0.5, -6.5, 5, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -4, -9, 5, 2, '#587f87');
    px(ctx, -1, -10, 4, 2, '#ebe2cc');
    px(ctx, 1, -5, 4, 2, '#c43e4f');
    ctx.restore();
    return;
  }

  if (isRunning) {
    ctx.rotate(Math.max(-0.15, Math.min(0.15, p.vx * 0.0013)));
  }

  const drawBow = () => {
    ctx.save();
    ctx.translate(0, -7 + bob);
    ctx.rotate(p.aimAngle);
    const drawBack = arrow.state === 'charging' ? p.drawCharge * 5 : 0;
    const flex = arrow.state === 'charging' ? p.drawCharge * 1.4 : 0;
    // Taut bowstring
    ctx.strokeStyle = '#f2ead7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6 - flex * 0.6, -7.2);
    ctx.lineTo(4.5 - drawBack, 0);
    ctx.lineTo(6 - flex * 0.6, 7.2);
    ctx.stroke();
    // Detailed dark-wood recurve bow with dark outline, ash grain & gilded nocks
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1.5, 0, 8.2, -1.18, 1.18);
    ctx.stroke();
    ctx.strokeStyle = '#ba8750';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1.5, 0, 8.2, -1.18, 1.18);
    ctx.stroke();
    px(ctx, 4.5 - flex * 0.5, -8.2, 2, 2, '#f0ce7d');
    px(ctx, 4.5 - flex * 0.5, 6.2, 2, 2, '#f0ce7d');
    px(ctx, 8.5, -1.5, 2, 3, '#6e452b'); // leather grip wrap

    // Nocked golden arrow & full-charge star glint
    if (arrow.state === 'charging') {
      px(ctx, 3.5 - drawBack, -1, 11, 2, '#1a1310');
      px(ctx, 3.5 - drawBack, -0.5, 11, 1, p.drawCharge >= 0.88 ? '#fff6c4' : '#e6d3a5');
      px(ctx, 12 - drawBack, -1.5, 3, 3, p.drawCharge >= 0.88 ? '#ffffff' : '#ffe599');
      px(ctx, 2 - drawBack, -2, 2, 4, '#c43e4f');
      if (p.drawCharge >= 0.88) {
        const spark = 1 + Math.sin(time * 24) * 0.5;
        ctx.strokeStyle = '#fff5c2';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(14 - drawBack, -4 * spark);
        ctx.lineTo(14 - drawBack, 4 * spark);
        ctx.moveTo(14 - drawBack - 4 * spark, 0);
        ctx.lineTo(14 - drawBack + 4 * spark, 0);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const aimingNorth = Math.sin(p.aimAngle) < -0.35;
  if (aimingNorth) drawBow();

  // Articulated leather-wrapped dark boots synced to gait distance
  const stride = isMoving ? Math.sin(p.walkCycle) * (isRunning ? 3.2 : 2.2) : 0;
  px(ctx, -4.5, -3 + Math.round(stride), 3.5, 4.5, '#0e1217');
  px(ctx, -3.5, -2 + Math.round(stride), 1.5, 2.5, '#3b484f');
  px(ctx, 1, -3 - Math.round(stride), 3.5, 4.5, '#0e1217');
  px(ctx, 2, -2 - Math.round(stride), 1.5, 2.5, '#3b484f');

  // Layered 16-bit dark-fantasy traveler cloak with inner crimson lining & crisp dark outline
  px(ctx, -7, -12 + bob, 14, 11, '#0b1015');
  px(ctx, -6, -11 + bob, 12, 9, '#21363d');
  px(ctx, -5, -11 + bob, 10, 8, '#304e57');
  // Sunlit left cloth fold & deep right shade
  px(ctx, -5, -10 + bob, 4, 7, '#48707a');
  px(ctx, -5, -10 + bob, 2, 5, '#62909c');
  // Inner crimson hem glimpse
  px(ctx, -3, -3 + bob, 6, 1, '#962f3c');
  // Leather belt, brass eclipse buckle & tunic split
  px(ctx, -5, -5 + bob, 10, 1.5, '#1c1512');
  px(ctx, -1.5, -5.5 + bob, 3, 2, '#e6c373');
  px(ctx, -0.5, -5 + bob, 1, 1, '#1c1512');

  // Sculpted bone-ivory shoulder mantle with layered shading & crimson clasp
  px(ctx, -7, -12.5 + bob, 14, 4, '#0c1116');
  px(ctx, -6, -11.5 + bob, 12, 3, '#d9cfb8');
  px(ctx, -5, -11.5 + bob, 6, 1.5, '#f5efe0');
  px(ctx, -1.5, -11 + bob, 3, 2.5, '#c43e4f');
  px(ctx, -0.5, -10.5 + bob, 1, 1, '#ff8e9c');

  // Leather quiver over left shoulder with single radiant golden arrow when held
  px(ctx, -7, -15 + bob, 3.5, 6, '#1a120e');
  px(ctx, -6.5, -14.5 + bob, 2.5, 5, '#473024');
  if (arrow.state === 'held' || arrow.state === 'charging') {
    px(ctx, -7, -17.5 + bob, 3.5, 2.5, '#ffe599');
    px(ctx, -6, -18.5 + bob, 1.5, 1.5, '#ffffff');
    px(ctx, -7, -15.5 + bob, 2.5, 1.5, '#c43e4f');
  }

  // Tapered dark-fantasy cowl / hood with multi-tone pixel rim highlight
  px(ctx, -5, -20 + bob, 10, 10, '#0a0e14');
  px(ctx, -6, -17.5 + bob, 12, 6, '#0a0e14');
  px(ctx, -4, -19 + bob, 8, 8, '#263f47');
  px(ctx, -5, -16.5 + bob, 10, 4.5, '#263f47');
  px(ctx, -3, -19 + bob, 5, 5, '#3f6570');
  px(ctx, -2, -19.5 + bob, 3, 2, '#6293a1');

  if (!aimingNorth) {
    // Shadowed hood opening with subtle pale vigilant eye glint
    px(ctx, -3.5, -14 + bob, 7, 3.5, '#090c12');
    const ex = Math.cos(p.aimAngle) > -0.2 ? 1 : -2.5;
    px(ctx, ex, -13 + bob, 1.5, 1.5, '#f0faf8');
  }

  if (!aimingNorth) drawBow();

  ctx.restore();
}

export function drawDetailedBoss(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  camX: number,
  camY: number,
  time: number
): void {
  const x = Math.round(b.x - camX);
  const y = Math.round(b.y - camY);
  const flash = b.hitFlash > 0;
  const deathFade = b.dying ? Math.max(0.12, b.deathTimer / 2.2) : 1;

  ctx.save();
  ctx.globalAlpha = deathFade;

  // Unique crumbling death jitter as guardian dissolves into elemental ash
  if (b.dying) {
    const jitter = (1 - deathFade) * 3.5;
    ctx.translate(
      Math.round((Math.sin(time * 52) * jitter)),
      Math.round((1 - deathFade) * 10)
    );
  }

  if (!drawEarthOrNatureBoss(ctx, b, x, y, camX, camY, time, flash)) {
    drawWaterOrFireBoss(ctx, b, x, y, camX, camY, time, flash);
  }

  // Subtle elemental telegraph pulse during boss windup / attack preparation
  if (
    !b.dying &&
    b.active &&
    b.introTimer <= 0 &&
    !b.weakExposed &&
    (b.state.includes('windup') || b.state.includes('cast') || b.state.includes('charge_prep'))
  ) {
    const pulse = 0.22 + 0.18 * Math.sin(time * 18);
    const auraCol =
      b.element === 'earth'
        ? '#e6c373'
        : b.element === 'nature'
          ? '#76e6c1'
          : b.element === 'water'
            ? '#6bc5e8'
            : '#ff8a42';
    ctx.save();
    ctx.strokeStyle = auraCol;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y - 4, b.radius + 4 + Math.sin(time * 14) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Distinct muted metallic/stone rim shimmer when an arrow deflects off invulnerable armor
  if (b.armorDeflectFlash > 0 && !b.dying) {
    const deflectAlpha = Math.min(1, b.armorDeflectFlash / 0.14) * 0.42;
    ctx.strokeStyle = `rgba(176, 194, 214, ${deflectAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - 4, b.radius + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Natural, boss-integrated weak point highlight & directional aperture light cue
  drawBossWeakPointOverlay(ctx, b, camX, camY, time);

  ctx.restore();
}
