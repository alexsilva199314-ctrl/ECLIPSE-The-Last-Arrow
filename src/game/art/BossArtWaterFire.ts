import type { BossEntity } from '../types';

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
 * 16-bit pixel art renderers for all 6 Water & Fire Elemental Guardians:
 * Water: 1. The Drowned King      2. The Leviathan of Glass  3. The Nameless Tide
 * Fire:  1. The Ashen Colossus    2. The Cinder Oracle       3. The Last Furnace
 */
export function drawWaterOrFireBoss(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): boolean {
  switch (b.id) {
    case 'king':
      drawDrownedKing16(ctx, b, x, y, time, flash);
      return true;
    case 'leviathan':
      drawLeviathanOfGlass16(ctx, b, x, y, time, flash);
      return true;
    case 'tide':
      drawNamelessTide16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    case 'colossus':
      drawAshenColossus16(ctx, b, x, y, time, flash);
      return true;
    case 'oracle':
      drawCinderOracle16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    case 'furnace':
      drawLastFurnace16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    default:
      return false;
  }
}

// ============================================================================
// WATER 01 — THE DROWNED KING (Upgraded 16-bit Submerged Sovereign)
// ============================================================================
function drawDrownedKing16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const rise = (1 - b.submerged) * 28;

  // Concentric foaming whirlpool ripples
  ctx.strokeStyle = '#6bc5e8';
  ctx.globalAlpha = 0.48 + Math.sin(time * 3.5) * 0.18;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 34 + Math.sin(time * 4) * 3, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#dcf7ff';
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 21 + Math.cos(time * 4.5) * 2, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Shimmering water reflection
  ctx.fillStyle = 'rgba(107, 197, 232, 0.15)';
  ctx.fillRect(x - 16, y + 7, 32, 13);

  ctx.save();
  ctx.translate(x, y - rise * 0.68);
  ctx.scale(b.squashX, b.squashY);
  ctx.globalAlpha = Math.max(0.28, 1 - b.submerged * 0.68);

  // Flowing royal drowned cloak with barnacle trim & trailing kelp ribbons
  const wave = Math.sin(time * 4.2) * 3;
  ctx.fillStyle = flash ? '#ffffff' : '#09121e';
  ctx.beginPath();
  ctx.moveTo(-32, 18);
  ctx.lineTo(-20, -26);
  ctx.lineTo(20, -26);
  ctx.lineTo(32, 18);
  ctx.lineTo(14 + wave, 14);
  ctx.lineTo(0, 20);
  ctx.lineTo(-14 - wave, 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : '#183650';
  ctx.beginPath();
  ctx.moveTo(-25, 14);
  ctx.lineTo(-16, -23);
  ctx.lineTo(16, -23);
  ctx.lineTo(25, 14);
  ctx.closePath();
  ctx.fill();
  // Wet gold royal embroidery along robe edges
  px(ctx, -18, -20, 2, 30, '#8f7744');
  px(ctx, 16, -20, 2, 30, '#8f7744');

  // Oxidized gold pauldrons with turquoise patina
  for (const side of [-1, 1]) {
    const sx = side < 0 ? -24 : 12;
    px(ctx, sx, -26, 12, 10, '#121c26');
    px(ctx, sx + 1, -25, 10, 8, '#877041');
    px(ctx, sx + 1, -25, 10, 2, '#d9bc75');
    px(ctx, sx + 3, -21, 5, 3, '#3b7f7c');
  }

  // Hollow skeletal ribcage framing his magical beating heart
  px(ctx, -11, -14, 22, 23, '#060d15');
  for (let r = 0; r < 4; r++) {
    const ry = -12 + r * 5;
    px(ctx, -13, ry, 7, 2, '#bdd0db');
    px(ctx, 6, ry, 7, 2, '#bdd0db');
    px(ctx, -12, ry, 5, 1, '#edf7fc');
    px(ctx, 7, ry, 5, 1, '#edf7fc');
  }

  // Shadowed bearded/hollow drowned visage & towering jagged golden crown
  px(ctx, -12, -37, 24, 16, '#070e18');
  px(ctx, -10, -35, 20, 12, '#142636');
  px(ctx, -7, -30, 5, 3, '#7ce4ff');
  px(ctx, 2, -30, 5, 3, '#7ce4ff');
  px(ctx, -6, -29, 2, 1, '#ffffff');
  px(ctx, 3, -29, 2, 1, '#ffffff');

  px(ctx, -14, -40, 28, 5, '#9e8247');
  px(ctx, -14, -47, 3, 8, '#d4b772');
  px(ctx, -7, -50, 3, 11, '#e6c87c');
  px(ctx, -2, -52, 4, 13, '#fff0b3');
  px(ctx, 4, -50, 3, 11, '#e6c87c');
  px(ctx, 11, -47, 3, 8, '#d4b772');

  // Beating crimson-coral heart weak point
  if (b.weakExposeAmount > 0.1) {
    const beat = 1 + Math.sin(time * 11) * 0.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 110, 127, ${0.52 * b.weakExposeAmount})`;
    ctx.beginPath();
    ctx.arc(0, -2, 18 * beat, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ff4a68';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.arc(0, -2, 9 * beat, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd1da';
    ctx.beginPath();
    ctx.arc(0, -2, 4.5 * beat, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -1, -3, 2, 2, '#ffffff');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ============================================================================
// WATER 02 — THE LEVIATHAN OF GLASS (Translucent Crystal Aquatic Serpent)
// ============================================================================
function drawLeviathanOfGlass16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const slither = Math.sin(time * 4.2);

  // Rippling crystal caustics under body
  ctx.strokeStyle = 'rgba(130, 224, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 40, 16, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(b.facing * b.squashX, b.squashY);

  // Articulated sinuous crystal tail segments trailing behind
  for (let seg = 4; seg >= 1; seg--) {
    const sx = -seg * 13;
    const sy = Math.sin(time * 4.5 - seg * 0.9) * 8 + seg * 1.5;
    const r = 13 - seg * 1.8;
    // Translucent dark crystal rim
    ctx.fillStyle = '#0e283b';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r, sy);
    ctx.closePath();
    ctx.fill();
    // Glass interior facet
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(107, 197, 232, 0.55)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r + 2);
    ctx.lineTo(sx + r - 2, sy);
    ctx.lineTo(sx, sy + r - 2);
    ctx.lineTo(sx - r + 2, sy);
    ctx.closePath();
    ctx.fill();
    // Specular prism highlight
    px(ctx, sx - 2, sy - r + 3, 4, 2, '#e6fbff');
  }

  // Sweeping translucent glass pectoral fins
  ctx.fillStyle = 'rgba(92, 189, 230, 0.48)';
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.lineTo(-22, -32 + slither * 4);
  ctx.lineTo(6, -16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 10);
  ctx.lineTo(-20, 30 - slither * 4);
  ctx.lineTo(6, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9f6ff';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Main transparent crystal carapace thorax
  ctx.fillStyle = '#0d2233';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(104, 199, 235, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Faceted prismatic glass ribs across carapace
  ctx.strokeStyle = '#a8ecff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-16, -9);
  ctx.lineTo(0, -14);
  ctx.lineTo(16, -8);
  ctx.moveTo(-14, 9);
  ctx.lineTo(0, 14);
  ctx.lineTo(14, 8);
  ctx.stroke();

  // Luminous internal organ visible through the transparent glass thorax!
  const organGlow = b.weakExposeAmount > 0.1 ? 0.55 + b.weakExposeAmount * 0.45 : 0.25;
  const organBeat = 1 + Math.sin(time * 9) * 0.15;
  if (b.weakExposeAmount > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(175, 245, 255, ${0.52 * b.weakExposeAmount})`;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * organBeat, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = b.weakExposed ? '#ffe89e' : '#7ae8ff';
  ctx.globalAlpha = organGlow;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8 * organBeat, 6 * organBeat, 0, 0, Math.PI * 2);
  ctx.fill();
  px(ctx, -2, -2, 4, 4, '#ffffff');
  ctx.globalAlpha = 1;

  // Armored crystalline serpent head & jaws with multi-faceted crest
  ctx.fillStyle = '#0d2233';
  ctx.beginPath();
  ctx.moveTo(16, -13);
  ctx.lineTo(38, -4);
  ctx.lineTo(34, 9);
  ctx.lineTo(16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#63c6eb';
  ctx.beginPath();
  ctx.moveTo(18, -10);
  ctx.lineTo(35, -3);
  ctx.lineTo(31, 6);
  ctx.lineTo(18, 9);
  ctx.closePath();
  ctx.fill();
  // Razor glass crown crest & glowing pale eyes
  px(ctx, 16, -19, 4, 9, '#c7f5ff');
  px(ctx, 22, -16, 3, 7, '#ffffff');
  px(ctx, 25, -5, 4, 3, '#071421');
  px(ctx, 26, -4, 3, 2, b.weakExposed ? '#ffe89e' : '#ffffff');

  ctx.restore();
}

// ============================================================================
// WATER 03 — THE NAMELESS TIDE (Shapeshifting Dark Water, Sunken Armor & Faces)
// ============================================================================
function drawNamelessTide16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  // Draw ethereal water clones first if spawned
  if (b.clones) {
    for (const c of b.clones) {
      const cx = Math.round(c.x - camX);
      const cy = Math.round(c.y - camY);
      ctx.save();
      ctx.globalAlpha = c.alpha * 0.65;
      ctx.fillStyle = '#0d263b';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6bc5e8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      px(ctx, cx - 5, cy - 8, 3, 3, '#b8f0ff');
      px(ctx, cx + 2, cy - 8, 3, 3, '#b8f0ff');
      ctx.restore();
    }
  }

  // Massive churning abyssal surge pool
  ctx.fillStyle = 'rgba(4, 14, 26, 0.72)';
  ctx.beginPath();
  ctx.ellipse(x, y + 18, 52 + Math.sin(time * 5) * 4, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5ab8e0';
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(b.squashX, b.squashY);

  // Continuously morphing layered dark-water wave silhouette
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = flash ? '#ffffff' : layer === 0 ? '#071524' : '#13324d';
    ctx.beginPath();
    const pts = 16;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const morph =
        Math.sin(a * 3 + time * 4.2 + layer) * 6 +
        Math.cos(a * 5 - time * 3.1) * 4;
      const rx = (layer === 0 ? 38 : 30) + morph;
      const ry = (layer === 0 ? 34 : 26) + morph * 0.8;
      const px0 = Math.cos(a) * rx;
      const py0 = Math.sin(a) * ry - 6;
      if (i === 0) ctx.moveTo(px0, py0);
      else ctx.lineTo(px0, py0);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Drifting shards of ancient corroded armor suspended inside the dark water
  for (let i = 0; i < 4; i++) {
    const a = time * 1.1 + (i / 4) * Math.PI * 2;
    const ax = Math.cos(a) * 28;
    const ay = Math.sin(a) * 22 - 6;
    px(ctx, ax - 6, ay - 6, 12, 12, '#1d2b38');
    px(ctx, ax - 5, ay - 5, 10, 8, '#465e73');
    px(ctx, ax - 4, ay - 5, 8, 2, '#9eb6c9');
    px(ctx, ax - 2, ay, 4, 2, '#c9a962');
  }

  // Swirling mournful forgotten faces emerging from the tide
  for (let f = 0; f < 3; f++) {
    const fa = -time * 0.9 + (f / 3) * Math.PI * 2;
    const fx = Math.cos(fa) * 19;
    const fy = Math.sin(fa) * 15 - 8;
    ctx.globalAlpha = 0.72;
    px(ctx, fx - 5, fy - 6, 10, 12, '#224561');
    px(ctx, fx - 4, fy - 5, 8, 9, '#9fd5e8');
    px(ctx, fx - 3, fy - 2, 2, 2, '#071421');
    px(ctx, fx + 1, fy - 2, 2, 2, '#071421');
    px(ctx, fx - 2, fy + 2, 4, 2, '#071421');
    ctx.globalAlpha = 1;
  }

  // Tiny brilliant golden light at its center (Weak point!)
  if (b.weakExposeAmount > 0.1) {
    const p = 0.8 + 0.2 * Math.sin(time * 13);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 224, 130, ${0.65 * b.weakExposeAmount * p})`;
    ctx.beginPath();
    ctx.arc(0, -6, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffe27a';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.arc(0, -6, 6.5 * p, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -2, -8, 4, 4, '#ffffff');
    ctx.globalAlpha = 1;
  } else {
    // Faint pinpoint ember of golden sorrow barely glimpsed inside the water
    ctx.fillStyle = 'rgba(255, 226, 122, 0.35)';
    ctx.fillRect(-1, -7, 2, 2);
  }

  ctx.restore();
}

// ============================================================================
// FIRE 01 — THE ASHEN COLOSSUS (Upgraded 16-bit Obsidian Greatknight)
// ============================================================================
function drawAshenColossus16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const p2 = b.phase >= 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.beginPath();
  ctx.ellipse(x, y + 22, 36, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(b.squashX, b.squashY);

  // Billowing multi-fold tattered ember cape
  const wave = Math.sin(time * 6) * 5;
  ctx.fillStyle = p2 ? '#591614' : '#2b1315';
  ctx.beginPath();
  ctx.moveTo(-26, -28);
  ctx.lineTo(26, -28);
  ctx.lineTo(35 + wave, 20);
  ctx.lineTo(14 + wave * 0.6, 14);
  ctx.lineTo(0 + wave * 0.8, 22);
  ctx.lineTo(-14 + wave * 0.5, 14);
  ctx.lineTo(-35 + wave, 20);
  ctx.closePath();
  ctx.fill();
  if (p2) {
    ctx.strokeStyle = '#ff7f3f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Colossal ornate notched obsidian greatsword
  ctx.save();
  ctx.rotate(b.state === 'sword_windup' ? -1.12 : b.state === 'recover' ? 0.98 : 0.22);
  px(ctx, 19, -58, 12, 66, '#120d10');
  px(ctx, 21, -56, 8, 62, p2 ? '#ad3d22' : '#4f4245');
  px(ctx, 24, -54, 2, 58, p2 ? '#ffea94' : '#968285');
  px(ctx, 12, 4, 26, 6, '#1c1518');
  px(ctx, 14, 5, 22, 4, p2 ? '#ff9e44' : '#7d686b');
  px(ctx, 23, 10, 4, 13, '#3d3033');
  ctx.restore();

  // Towering fluted gothic blackened plate armor
  px(ctx, -25, -34, 50, 54, flash ? '#ffffff' : '#100c0e');
  px(ctx, -22, -31, 44, 48, flash ? '#ffffff' : '#2b2226');
  px(ctx, -19, -28, 38, 42, flash ? '#ffffff' : '#403338');
  // Ornate horned shoulder pauldrons
  for (const side of [-1, 1]) {
    const sx = side < 0 ? -31 : 15;
    px(ctx, sx, -34, 16, 18, '#171114');
    px(ctx, sx + 2, -32, 12, 14, '#4d3d42');
    px(ctx, sx + 2, -32, 12, 3, p2 ? '#ff9e44' : '#857075');
    px(ctx, sx + (side < 0 ? -2 : 14), -38, 4, 8, '#6e5a5f');
  }
  if (p2) {
    px(ctx, -15, -16, 2, 18, '#ff6a2b');
    px(ctx, 13, -16, 2, 18, '#ff6a2b');
    px(ctx, -9, 13, 18, 2, '#ff9e44');
  }

  // Cathedral horned greathelm with blazing furnace visor
  px(ctx, -12, -46, 24, 18, '#100c0e');
  px(ctx, -10, -44, 20, 14, '#3a2d32');
  px(ctx, -10, -44, 20, 3, '#786369');
  px(ctx, -18, -52, 6, 14, '#59484b');
  px(ctx, -17, -57, 4, 6, '#947e82');
  px(ctx, 12, -52, 6, 14, '#59484b');
  px(ctx, 13, -57, 4, 6, '#947e82');
  px(ctx, -8, -38, 16, 4, '#100707');
  px(ctx, -6, -37, 12, 2, p2 ? '#ffe56b' : '#ff7f3f');

  // Interlocking furnace-grate chest doors revealing blazing sun core
  const slide = Math.round(b.weakExposeAmount * 13);
  px(ctx, -13, -9, 26, 22, '#0d0708');
  if (b.weakExposeAmount > 0.1) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 12);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 130, 50, ${0.55 * b.weakExposeAmount * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 2, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = p2 ? '#ff3c1f' : '#ff8c2e';
    ctx.globalAlpha = b.weakExposeAmount * pulse;
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -2, 0, 4, 4, '#ffffff');
    ctx.globalAlpha = 1;
  }

  px(ctx, -14 - slide, -10, 14, 24, '#1c1518');
  px(ctx, -13 - slide, -9, 12, 22, '#47393d');
  px(ctx, -9 - slide, -6, 4, 16, '#21181b');
  px(ctx, 0 + slide, -10, 14, 24, '#1c1518');
  px(ctx, 1 + slide, -9, 12, 22, '#47393d');
  px(ctx, 5 + slide, -6, 4, 16, '#21181b');

  ctx.restore();
}

// ============================================================================
// FIRE 02 — THE CINDER ORACLE (Floating Robed Figure + Orbiting Burning Masks)
// ============================================================================
function drawCinderOracle16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  // Illusory fiery mirror copies when active
  if (b.clones) {
    for (const c of b.clones) {
      const cx = Math.round(c.x - camX);
      const cy = Math.round(c.y - camY);
      ctx.save();
      ctx.globalAlpha = c.alpha * 0.55;
      ctx.fillStyle = '#3b1818';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 32);
      ctx.lineTo(cx + 16, cy + 16);
      ctx.lineTo(cx - 16, cy + 16);
      ctx.closePath();
      ctx.fill();
      px(ctx, cx - 5, cy - 30, 10, 12, '#d9cfc0');
      px(ctx, cx - 2, cy - 26, 4, 4, '#ff8a42');
      ctx.restore();
    }
  }

  const floatY = Math.sin(time * 2.6) * 4;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(x, y + 24, 24, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + floatY);
  ctx.scale(b.squashX, b.squashY);

  // Orbiting charred stone fragments & weeping ceramic masks
  for (let m = 0; m < 3; m++) {
    const a = time * 1.5 + (m / 3) * Math.PI * 2;
    const mx = Math.cos(a) * 34;
    const my = Math.sin(a) * 14 - 14;
    px(ctx, mx - 6, my - 8, 12, 15, '#171012');
    px(ctx, mx - 5, my - 7, 10, 13, '#cfc3b4');
    px(ctx, mx - 3, my - 4, 2, 3, '#170c0c');
    px(ctx, mx + 1, my - 4, 2, 3, '#170c0c');
    px(ctx, mx - 3, my - 3, 2, 1, '#ff7f3f');
    px(ctx, mx + 1, my - 3, 2, 1, '#ff7f3f');
    // Trailing ember wisp under floating mask
    px(ctx, mx - 1, my + 7, 2, 4, '#ff9e44');
  }

  // Tall, slender, graceful robe of layered ash & gilded ember trim
  const hemWave = Math.sin(time * 4.5) * 4;
  ctx.fillStyle = flash ? '#ffffff' : '#140d10';
  ctx.beginPath();
  ctx.moveTo(-22 + hemWave, 20);
  ctx.lineTo(-14, -28);
  ctx.lineTo(14, -28);
  ctx.lineTo(22 - hemWave, 20);
  ctx.lineTo(8, 15);
  ctx.lineTo(0, 23);
  ctx.lineTo(-8, 15);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : '#332529';
  ctx.beginPath();
  ctx.moveTo(-17 + hemWave * 0.7, 16);
  ctx.lineTo(-11, -25);
  ctx.lineTo(11, -25);
  ctx.lineTo(17 - hemWave * 0.7, 16);
  ctx.closePath();
  ctx.fill();

  // Ornate golden-ember liturgical mantle & floating sleeves
  px(ctx, -18, -26, 36, 8, '#1a1114');
  px(ctx, -16, -25, 32, 6, '#593332');
  px(ctx, -16, -25, 32, 2, '#d9a452');
  px(ctx, -3, -20, 6, 34, '#6e2620');
  px(ctx, -1, -18, 2, 30, '#e6b865');

  // Radiant broken eclipse halo behind central mask
  ctx.strokeStyle = b.weakExposed ? '#fff0b3' : '#ff8a42';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -34, 17, 0.3, Math.PI * 2 - 0.3);
  ctx.stroke();

  // Tall sculpted central ceramic oracle mask (splits open to reveal the flame weak point!)
  const split = Math.round(b.weakExposeAmount * 7);
  px(ctx, -9, -46, 18, 22, '#0f0809');

  if (b.weakExposeAmount > 0.1) {
    const fPulse = 0.85 + 0.15 * Math.sin(time * 15);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 190, 90, ${0.6 * b.weakExposeAmount * fPulse})`;
    ctx.beginPath();
    ctx.arc(0, -35, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sacred flickering white-gold memory flame inside the central mask
    ctx.fillStyle = '#ff7f3f';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.lineTo(7, -33);
    ctx.lineTo(0, -27);
    ctx.lineTo(-7, -33);
    ctx.closePath();
    ctx.fill();
    px(ctx, -3, -39, 6, 8, '#fff4b8');
    px(ctx, -1, -38, 2, 5, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // Left & right halves of central porcelain mask
  px(ctx, -10 - split, -47, 10, 23, '#171012');
  px(ctx, -9 - split, -46, 9, 21, flash ? '#ffffff' : '#dfd4c5');
  px(ctx, -7 - split, -39, 4, 3, '#170a0a');
  px(ctx, -6 - split, -38, 2, 1, '#ff7f3f');

  px(ctx, 0 + split, -47, 10, 23, '#171012');
  px(ctx, 0 + split, -46, 9, 21, flash ? '#ffffff' : '#dfd4c5');
  px(ctx, 3 + split, -39, 4, 3, '#170a0a');
  px(ctx, 4 + split, -38, 2, 1, '#ff7f3f');

  ctx.restore();
}

// ============================================================================
// FIRE 03 — THE LAST FURNACE (Colossal Armored Living Smelter-Colossus)
// ============================================================================
function drawLastFurnace16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  const rumble = Math.sin(time * 5.2) * (b.phase >= 3 ? 2.2 : 1.2);
  const p3 = b.phase >= 3;

  // Molten heat shadow beneath chassis
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  ctx.ellipse(x, y + 32, 62, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy riveted furnace-piston arms
  const drawPistonArm = (fx: number, fy: number, isLeft: boolean) => {
    const ax = Math.round(fx - camX);
    const ay = Math.round(fy - camY);
    const hover = Math.sin(time * 3.4 + (isLeft ? 0 : Math.PI)) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(ax, ay + 16, 19, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, ax - 17, ay - 15 + hover, 34, 28, flash ? '#ffffff' : '#140d0e');
    px(ctx, ax - 15, ay - 13 + hover, 30, 24, flash ? '#ffffff' : '#382a2c');
    px(ctx, ax - 14, ay - 13 + hover, 28, 3, '#6e5456');
    // Glowing smelter vents across knuckles
    for (let v = 0; v < 3; v++) {
      px(ctx, ax - 11 + v * 9, ay - 4 + hover, 5, 10, '#140808');
      px(ctx, ax - 10 + v * 9, ay - 3 + hover, 3, 8, p3 ? '#ffe57a' : '#ff6b2b');
    }
  };
  drawPistonArm(b.leftArm.x, b.leftArm.y, true);
  drawPistonArm(b.rightArm.x, b.rightArm.y, false);

  ctx.save();
  ctx.translate(x, y + rumble);
  ctx.scale(b.squashX, b.squashY);

  // Twin industrial cathedral chimney stacks rising from back, venting fire
  for (const cx of [-34, 22]) {
    px(ctx, cx, -66, 12, 34, '#120b0c');
    px(ctx, cx + 2, -64, 8, 30, '#362729');
    px(ctx, cx - 2, -68, 16, 4, '#594143');
    // Chimney glow
    const f = Math.sin(time * 12 + cx) * 3;
    px(ctx, cx + 2, -74 + f, 8, 6, '#ff6e2b');
    px(ctx, cx + 4, -76 + f, 4, 5, '#ffe57a');
  }

  // Massive cast-iron boiler torso with riveted iron bands & magma cracks
  px(ctx, -44, -40, 88, 66, flash ? '#ffffff' : '#120b0c');
  px(ctx, -40, -36, 80, 58, flash ? '#ffffff' : '#2e2224');
  px(ctx, -36, -32, 72, 50, flash ? '#ffffff' : '#403033');
  px(ctx, -36, -32, 72, 4, '#755a5c');
  // Riveted horizontal armor bands
  px(ctx, -40, -20, 80, 4, '#1f1517');
  px(ctx, -40, 12, 80, 4, '#1f1517');
  for (let rx = -34; rx <= 32; rx += 11) {
    px(ctx, rx, -19, 2, 2, '#8a6f6d');
    px(ctx, rx, 13, 2, 2, '#8a6f6d');
  }
  // Glowing vertical magma conduits on flanks
  px(ctx, -30, -14, 4, 24, '#ff5921');
  px(ctx, -29, -12, 2, 20, '#ffd975');
  px(ctx, 26, -14, 4, 24, '#ff5921');
  px(ctx, 27, -12, 2, 20, '#ffd975');

  // Heavy domed iron helm fused into furnace crown
  px(ctx, -18, -56, 36, 22, '#120b0c');
  px(ctx, -16, -54, 32, 18, '#38292c');
  px(ctx, -14, -54, 28, 3, '#755b5e');
  // Crown grate eyes
  px(ctx, -11, -46, 22, 6, '#0f0606');
  px(ctx, -9, -45, 5, 4, '#ff8c38');
  px(ctx, -2, -45, 4, 4, '#ffe57a');
  px(ctx, 4, -45, 5, 4, '#ff8c38');

  // Enormous Living Furnace Chamber inside chest revealing the Primordial Flame!
  const slide = Math.round(b.weakExposeAmount * 16);
  px(ctx, -18, -14, 36, 28, '#0c0505');
  if (b.weakExposeAmount > 0.1) {
    const p = 0.82 + 0.18 * Math.sin(time * 14);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 132, 48, ${0.6 * b.weakExposeAmount * p})`;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ff491c';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.arc(0, 0, 13 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffbe47';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Glowing heat slits shining behind closed iron smelter grates
    for (let g = -12; g <= 10; g += 6) {
      px(ctx, g, -10, 2, 20, '#ff6826');
    }
  }

  // Heavy hinged iron furnace doors
  px(ctx, -19 - slide, -15, 19, 30, '#170f11');
  px(ctx, -17 - slide, -13, 15, 26, '#453437');
  px(ctx, -13 - slide, -9, 3, 18, '#170d0e');
  px(ctx, -7 - slide, -9, 3, 18, '#170d0e');

  px(ctx, 0 + slide, -15, 19, 30, '#170f11');
  px(ctx, 2 + slide, -13, 15, 26, '#453437');
  px(ctx, 5 + slide, -9, 3, 18, '#170d0e');
  px(ctx, 11 + slide, -9, 3, 18, '#170d0e');

  ctx.restore();
}
