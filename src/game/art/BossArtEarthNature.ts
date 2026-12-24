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
 * 16-bit pixel art renderers for all 6 Earth & Nature Elemental Guardians:
 * Earth:  1. The Ancient Guardian  2. The Buried Matriarch  3. The Worldroot Titan
 * Nature: 1. The Hollow Stag       2. The Thorned Choir     3. The Rootbound Saint
 */
export function drawEarthOrNatureBoss(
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
    case 'guardian':
      drawAncientGuardian16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    case 'matriarch':
      drawBuriedMatriarch16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    case 'worldroot':
      drawWorldrootTitan16(ctx, b, x, y, camX, camY, time, flash);
      return true;
    case 'stag':
      drawHollowStag16(ctx, b, x, y, time, flash);
      return true;
    case 'choir':
      drawThornedChoir16(ctx, b, x, y, time, flash);
      return true;
    case 'saint':
      drawRootboundSaint16(ctx, b, x, y, time, flash);
      return true;
    default:
      return false;
  }
}

// ============================================================================
// EARTH 01 — THE ANCIENT GUARDIAN (Upgraded 16-bit Stone Temple Sentinel)
// ============================================================================
function drawAncientGuardian16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  const breathe = Math.sin(time * 1.8) * 2.2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 46, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawGauntlet = (fx: number, fy: number, isLeft: boolean) => {
    const fxx = Math.round(fx - camX);
    const fyy = Math.round(fy - camY);
    const hover = Math.sin(time * 3.1 + (isLeft ? 0 : Math.PI)) * 2.2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(fxx, fyy + 14, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layered carved basalt & gold-inlaid stone gauntlet
    px(ctx, fxx - 16, fyy - 14 + hover, 32, 27, flash ? '#ffffff' : '#0f141c');
    px(ctx, fxx - 14, fyy - 12 + hover, 28, 23, flash ? '#ffffff' : '#2a3545');
    px(ctx, fxx - 13, fyy - 11 + hover, 26, 18, flash ? '#ffffff' : '#3c4b61');
    px(ctx, fxx - 13, fyy - 11 + hover, 26, 3, flash ? '#ffffff' : '#6f85a1');
    // Sculpted articulated stone fingers & brass knuckles
    for (let k = 0; k < 3; k++) {
      const kx = fxx - 12 + k * 9;
      px(ctx, kx, fyy + 5 + hover, 7, 6, '#1b222e');
      px(ctx, kx + 1, fyy + 6 + hover, 5, 4, '#4e6078');
      px(ctx, kx + 1, fyy + 6 + hover, 5, 1, '#c9a962');
    }
    // Glowing golden-cyan rune inlay
    px(ctx, fxx - 6, fyy - 6 + hover, 12, 8, '#111b24');
    px(ctx, fxx - 4, fyy - 4 + hover, 8, 2, '#e6c373');
    px(ctx, fxx - 1, fyy - 7 + hover, 2, 10, '#62e0f5');
    px(ctx, fxx - 2, fyy - 4 + hover, 4, 4, '#fff4cc');
    // Hanging ancient moss cluster
    px(ctx, fxx + (isLeft ? -14 : 5), fyy - 12 + hover, 9, 5, '#254a3a');
    px(ctx, fxx + (isLeft ? -12 : 8), fyy - 7 + hover, 4, 4, '#3c735a');
  };
  drawGauntlet(b.leftArm.x, b.leftArm.y, true);
  drawGauntlet(b.rightArm.x, b.rightArm.y, false);

  ctx.save();
  ctx.translate(x, y + breathe);
  ctx.scale(b.squashX, b.squashY);

  // Carved stone pedestal skirt & layered waist armor
  px(ctx, -28, 16, 56, 12, '#10151e');
  px(ctx, -25, 17, 50, 9, '#2b3647');
  px(ctx, -20, 19, 10, 6, '#43536b');
  px(ctx, -5, 19, 10, 7, '#8f7748');
  px(ctx, 10, 19, 10, 6, '#43536b');

  // Monolithic tiered basalt torso
  px(ctx, -34, -34, 68, 54, flash ? '#ffffff' : '#0f141c');
  px(ctx, -31, -31, 62, 48, flash ? '#ffffff' : '#283344');
  px(ctx, -28, -28, 56, 42, flash ? '#ffffff' : '#3a495e');
  px(ctx, -27, -28, 54, 3, '#6f85a1');
  // Ornate carved pillar ribs on torso flanks
  px(ctx, -24, -22, 4, 30, '#222b38');
  px(ctx, -23, -22, 2, 28, '#556982');
  px(ctx, 20, -22, 4, 30, '#222b38');
  px(ctx, 21, -22, 2, 28, '#556982');

  // Stepped temple shoulder pauldrons with gilded cornice & hanging vines
  for (const side of [-1, 1]) {
    const sx = side < 0 ? -38 : 18;
    px(ctx, sx, -38, 20, 18, '#101620');
    px(ctx, sx + 2, -36, 16, 14, '#44566e');
    px(ctx, sx + 2, -36, 16, 3, '#7e94b0');
    px(ctx, sx + 3, -26, 14, 2, '#c9a962');
    // Moss drapes
    px(ctx, sx + (side < 0 ? 2 : 6), -35, 12, 6, '#244738');
    px(ctx, sx + (side < 0 ? 5 : 10), -29, 5, 7, '#3b7057');
  }

  // Sculpted ancient horned deity mask / monolith head
  px(ctx, -18, -46, 36, 24, flash ? '#ffffff' : '#0f141c');
  px(ctx, -16, -44, 32, 20, flash ? '#ffffff' : '#364559');
  px(ctx, -16, -44, 32, 3, '#7b92ad');
  // Stepped gilded crown brow & tall curved stone horns
  px(ctx, -12, -48, 24, 5, '#8f7748');
  px(ctx, -10, -47, 20, 2, '#e6c373');
  px(ctx, -22, -52, 6, 14, '#4b5e75');
  px(ctx, -20, -56, 4, 6, '#879eb8');
  px(ctx, 16, -52, 6, 14, '#4b5e75');
  px(ctx, 16, -56, 4, 6, '#879eb8');

  // Deep-set glowing ancient eyes & carved jawline
  px(ctx, -11, -35, 8, 5, '#090e14');
  px(ctx, 3, -35, 8, 5, '#090e14');
  const eyeCol = b.active ? (b.weakExposed ? '#fff0b3' : '#e6c373') : '#294857';
  px(ctx, -9, -34, 5, 3, eyeCol);
  px(ctx, 4, -34, 5, 3, eyeCol);
  px(ctx, -8, -33, 2, 1, '#ffffff');
  px(ctx, 5, -33, 2, 1, '#ffffff');
  px(ctx, -7, -27, 14, 4, '#212a36');
  px(ctx, -2, -28, 4, 6, '#62e0f5');

  // Hinged bronze-and-basalt chest vault doors unveiling the golden crystal weak point
  const slide = Math.round(b.weakExposeAmount * 14);
  px(ctx, -15, -2, 30, 24, '#070a10');
  if (b.weakExposeAmount > 0.1) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 9.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(230, 195, 115, ${0.46 * b.weakExposeAmount * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 10, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#d9a441';
    ctx.globalAlpha = pulse * b.weakExposeAmount;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(11, 10);
    ctx.lineTo(0, 21);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0b3';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(6, 10);
    ctx.lineTo(0, 18);
    ctx.lineTo(-6, 10);
    ctx.closePath();
    ctx.fill();
    px(ctx, -2, 7, 4, 6, '#ffffff');
    ctx.globalAlpha = 1;
  }

  for (const side of [-1, 1]) {
    const dx = side < 0 ? -16 - slide : 0 + slide;
    px(ctx, dx, -3, 16, 26, '#18202c');
    px(ctx, dx + 1, -2, 14, 24, '#3c4d63');
    px(ctx, dx + 1, -2, 14, 2, '#7a91ab');
    px(ctx, dx + 4, 4, 8, 12, '#8f7748');
    px(ctx, dx + 5, 5, 6, 10, '#c9a962');
    px(ctx, dx + 6, 7, 4, 6, '#2b3647');
  }

  ctx.restore();
}

// ============================================================================
// EARTH 02 — THE BURIED MATRIARCH (Colossal Feminine Stone Guardian + Crown)
// ============================================================================
function drawBuriedMatriarch16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  const breathe = Math.sin(time * 1.6) * 2;

  // Cracked earth crater where her lower body remains buried in the sanctuary
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.beginPath();
  ctx.ellipse(x, y + 24, 52, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#635948';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 22, 48, 16, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Enormous floating cracked marble-and-mineral hands
  const drawHand = (fx: number, fy: number, isLeft: boolean) => {
    const hx = Math.round(fx - camX);
    const hy = Math.round(fy - camY);
    const bob = Math.sin(time * 2.7 + (isLeft ? 0 : 2.8)) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, hx - 13, hy - 14 + bob, 26, 26, flash ? '#ffffff' : '#14171f');
    px(ctx, hx - 11, hy - 12 + bob, 22, 22, flash ? '#ffffff' : '#4a4f59');
    px(ctx, hx - 10, hy - 12 + bob, 20, 4, '#8b9099');
    // Slender stone fingers + golden rings
    for (let f = 0; f < 4; f++) {
      px(ctx, hx - 10 + f * 5, hy + 8 + bob, 4, 7, '#2d323b');
      px(ctx, hx - 9 + f * 5, hy + 8 + bob, 2, 5, '#727885');
    }
    px(ctx, hx - 8, hy + 4 + bob, 16, 2, '#e6c373');
    // Mineral quartz crystal spur on wrist
    px(ctx, hx + (isLeft ? -14 : 10), hy - 8 + bob, 4, 9, '#d9a441');
    px(ctx, hx + (isLeft ? -13 : 11), hy - 11 + bob, 2, 5, '#fff0b3');
  };
  drawHand(b.leftArm.x, b.leftArm.y, true);
  drawHand(b.rightArm.x, b.rightArm.y, false);

  ctx.save();
  ctx.translate(x, y + breathe);
  ctx.scale(b.squashX, b.squashY);

  // Protective rotating stone barrier ring when shieldActive
  if (b.shieldActive) {
    for (let s = 0; s < 6; s++) {
      const a = time * 1.4 + (s / 6) * Math.PI * 2;
      const sx = Math.cos(a) * 44;
      const sy = Math.sin(a) * 26 + 4;
      px(ctx, sx - 6, sy - 10, 12, 20, '#181c24');
      px(ctx, sx - 4, sy - 8, 8, 16, '#5a616e');
      px(ctx, sx - 3, sy - 8, 6, 3, '#e6c373');
    }
  }

  // Flowing carved stone drapery & buried pedestal mantle
  ctx.fillStyle = flash ? '#ffffff' : '#151821';
  ctx.beginPath();
  ctx.moveTo(-42, 24);
  ctx.lineTo(-26, -24);
  ctx.lineTo(26, -24);
  ctx.lineTo(42, 24);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : '#3d424d';
  ctx.beginPath();
  ctx.moveTo(-36, 22);
  ctx.lineTo(-22, -21);
  ctx.lineTo(22, -21);
  ctx.lineTo(36, 22);
  ctx.closePath();
  ctx.fill();

  // Vertical chiseled mantle folds & golden mineral fractures
  px(ctx, -20, -16, 4, 34, '#272b33');
  px(ctx, 16, -16, 4, 34, '#272b33');
  px(ctx, -14, -18, 2, 34, '#707785');
  px(ctx, 12, -18, 2, 34, '#707785');
  // Crystalline golden ore clusters emerging from her shoulders
  px(ctx, -34, -26, 12, 14, '#1b1f29');
  px(ctx, -32, -24, 8, 10, '#626975');
  px(ctx, -35, -32, 4, 12, '#d4a342');
  px(ctx, -34, -35, 2, 6, '#fff0b3');
  px(ctx, 22, -26, 12, 14, '#1b1f29');
  px(ctx, 24, -24, 8, 10, '#626975');
  px(ctx, 31, -32, 4, 12, '#d4a342');
  px(ctx, 32, -35, 2, 6, '#fff0b3');

  // Sculpted serene feminine stone visage + weeping golden mineral veins
  px(ctx, -14, -44, 28, 24, flash ? '#ffffff' : '#14171f');
  px(ctx, -12, -42, 24, 20, flash ? '#ffffff' : '#656c78');
  px(ctx, -10, -40, 20, 16, flash ? '#ffffff' : '#858d9c');
  // Shadowed veil hood framing face
  px(ctx, -16, -42, 5, 22, '#2d323d');
  px(ctx, 11, -42, 5, 22, '#2d323d');
  // Glowing golden eyes & tear-lines
  px(ctx, -8, -34, 5, 3, '#101218');
  px(ctx, 3, -34, 5, 3, '#101218');
  px(ctx, -7, -33, 3, 2, '#ffd86b');
  px(ctx, 4, -33, 3, 2, '#ffd86b');
  px(ctx, -6, -31, 1, 5, '#c99738');
  px(ctx, 5, -31, 1, 5, '#c99738');

  // Towering ancient cathedral crown with golden mineral spires
  px(ctx, -16, -48, 32, 5, '#8f7239');
  px(ctx, -15, -47, 30, 2, '#e6c373');
  px(ctx, -14, -57, 4, 10, '#c9a962');
  px(ctx, -6, -61, 4, 14, '#e6c373');
  px(ctx, -1, -66, 2, 19, '#fff2c2');
  px(ctx, 2, -61, 4, 14, '#e6c373');
  px(ctx, 10, -57, 4, 10, '#c9a962');

  // Cracked armored bodice opening to expose her glowing golden mineral heart
  const open = Math.round(b.weakExposeAmount * 11);
  px(ctx, -12, -8, 24, 22, '#0a0c12');
  if (b.weakExposeAmount > 0.1) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 10);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 214, 107, ${0.5 * b.weakExposeAmount * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 3, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#e6b13c';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(10, 3);
    ctx.lineTo(0, 12);
    ctx.lineTo(-10, 3);
    ctx.closePath();
    ctx.fill();
    px(ctx, -3, 0, 6, 6, '#fff6cc');
    px(ctx, -1, 1, 2, 4, '#ffffff');
    ctx.globalAlpha = 1;
  }
  // Sliding carved armor plates
  px(ctx, -13 - open, -9, 13, 24, '#242933');
  px(ctx, -12 - open, -8, 11, 22, '#545b69');
  px(ctx, -8 - open, -4, 4, 14, '#c9a962');
  px(ctx, 0 + open, -9, 13, 24, '#242933');
  px(ctx, 1 + open, -8, 11, 22, '#545b69');
  px(ctx, 4 + open, -4, 4, 14, '#c9a962');

  ctx.restore();
}

// ============================================================================
// EARTH 03 — THE WORLDROOT TITAN (Living Ruined Temple + Enormous Ancient Roots)
// ============================================================================
function drawWorldrootTitan16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  camX: number,
  camY: number,
  time: number,
  flash: boolean
): void {
  const breathe = Math.sin(time * 1.4) * 2.5;
  const p3 = b.phase >= 3;

  // Massive earthen seismic shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  ctx.ellipse(x, y + 32, 64, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Giant rooted stone-temple pillar arms
  const drawTempleArm = (fx: number, fy: number, isLeft: boolean) => {
    const ax = Math.round(fx - camX);
    const ay = Math.round(fy - camY);
    const bob = Math.sin(time * 2.4 + (isLeft ? 0 : Math.PI)) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(ax, ay + 16, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, ax - 18, ay - 16 + bob, 36, 30, flash ? '#ffffff' : '#12151c');
    px(ctx, ax - 16, ay - 14 + bob, 32, 26, flash ? '#ffffff' : '#353e4a');
    px(ctx, ax - 15, ay - 14 + bob, 30, 4, '#6d7c8f');
    // Twisting ancient roots binding the masonry
    px(ctx, ax - 14, ay - 8 + bob, 28, 4, '#3d2a1d');
    px(ctx, ax - 12, ay - 7 + bob, 24, 2, '#694a33');
    px(ctx, ax - 4, ay - 12 + bob, 8, 22, '#2b1d14');
    // Glowing primordial vein
    px(ctx, ax - 2, ay - 6 + bob, 4, 12, p3 ? '#ffe580' : '#76e6c1');
  };
  drawTempleArm(b.leftArm.x, b.leftArm.y, true);
  drawTempleArm(b.rightArm.x, b.rightArm.y, false);

  ctx.save();
  ctx.translate(x, y + breathe);
  ctx.scale(b.squashX, b.squashY);

  // Colossal sprawling root legs anchoring the temple-body
  for (const r of [-46, -28, 16, 36]) {
    px(ctx, r, 10, 12, 24, '#1a120d');
    px(ctx, r + 2, 12, 8, 20, '#3d2b1f');
    px(ctx, r + 3, 12, 3, 16, '#634733');
  }

  // Main living temple hull: massive stepped stone nave & broken columns on shoulders
  px(ctx, -48, -42, 96, 66, flash ? '#ffffff' : '#11151d');
  px(ctx, -44, -38, 88, 58, flash ? '#ffffff' : '#2d3542');
  px(ctx, -40, -34, 80, 50, flash ? '#ffffff' : '#3d4859');
  px(ctx, -40, -34, 80, 4, '#708199');

  // Mini ruined colonnades & archways built directly onto its shoulders!
  for (const sx of [-42, -30, 22, 34]) {
    px(ctx, sx, -56, 8, 22, '#141921');
    px(ctx, sx + 1, -55, 6, 20, '#4f5e73');
    px(ctx, sx + 1, -55, 2, 20, '#7c90ab');
    px(ctx, sx - 1, -58, 10, 3, '#6b7e96');
  }
  // Broken temple pediment lintels across shoulders
  px(ctx, -45, -60, 26, 4, '#364152');
  px(ctx, 19, -60, 26, 4, '#364152');

  // Enormous braided roots wrapping across the entire stone torso
  px(ctx, -44, -18, 26, 6, '#362419');
  px(ctx, -42, -17, 22, 2, '#5e422e');
  px(ctx, 18, -18, 26, 6, '#362419');
  px(ctx, 20, -17, 22, 2, '#5e422e');
  px(ctx, -36, 4, 20, 6, '#362419');
  px(ctx, 16, 4, 20, 6, '#362419');
  // Lush moss & golden root veins
  px(ctx, -38, -36, 16, 6, '#274f3c');
  px(ctx, 22, -36, 16, 6, '#274f3c');
  px(ctx, -34, -30, 6, 8, '#3f7a5c');
  px(ctx, 28, -30, 6, 8, '#3f7a5c');

  // Monolithic Temple-Gate Head with triple ancient eyes & stepped spire
  px(ctx, -20, -56, 40, 28, flash ? '#ffffff' : '#10141c');
  px(ctx, -18, -54, 36, 24, flash ? '#ffffff' : '#3a4657');
  px(ctx, -18, -54, 36, 3, '#7b8fa8');
  // Central obelisk crown peak
  px(ctx, -10, -68, 20, 14, '#2a3340');
  px(ctx, -7, -72, 14, 6, '#c9a962');
  px(ctx, -2, -76, 4, 16, '#ffe599');
  // Three glowing primordial eyes
  px(ctx, -12, -44, 7, 4, '#090c12');
  px(ctx, 5, -44, 7, 4, '#090c12');
  px(ctx, -3, -49, 6, 4, '#090c12');
  const eyeCol = p3 ? '#fff3b8' : '#e6c373';
  px(ctx, -11, -43, 5, 2, eyeCol);
  px(ctx, 6, -43, 5, 2, eyeCol);
  px(ctx, -2, -48, 4, 2, '#76e6c1');

  // Primordial World-Core chamber inside its chest nave
  const slide = Math.round(b.weakExposeAmount * 16);
  px(ctx, -18, -14, 36, 30, '#070a0f');
  if (b.weakExposeAmount > 0.1) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 11);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(230, 195, 115, ${0.52 * b.weakExposeAmount * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 1, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#76e6c1';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.arc(0, 1, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(0, 1, 7.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -3, -2, 6, 6, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // Root-woven temple doors sealing the primordial core
  px(ctx, -19 - slide, -15, 19, 32, '#1a202b');
  px(ctx, -17 - slide, -13, 15, 28, '#465469');
  px(ctx, -14 - slide, -9, 9, 20, '#3d2a1d');
  px(ctx, -12 - slide, -7, 5, 16, '#c9a962');

  px(ctx, 0 + slide, -15, 19, 32, '#1a202b');
  px(ctx, 2 + slide, -13, 15, 28, '#465469');
  px(ctx, 5 + slide, -9, 9, 20, '#3d2a1d');
  px(ctx, 7 + slide, -7, 5, 16, '#c9a962');

  ctx.restore();
}

// ============================================================================
// NATURE 01 — THE HOLLOW STAG (Upgraded 16-bit Spectral Forest Sovereign)
// ============================================================================
function drawHollowStag16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const bob = b.state === 'charging' ? Math.sin(time * 28) * 3 : Math.sin(time * 2.8) * 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(x, y + 19, 28, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(b.facing * b.squashX, b.squashY);

  // Articulated slender bone-and-bark legs with bioluminescent hooves
  const legSwing = b.state === 'charging' ? Math.sin(time * 26) * 9 : Math.sin(time * 4) * 3.8;
  const drawLeg = (lx: number, swing: number, shade: string, hi: string) => {
    px(ctx, lx + swing, 1, 4, 16, shade);
    px(ctx, lx + swing + 1, 2, 2, 13, hi);
    px(ctx, lx + swing - 1, 15, 6, 4, '#0c1713');
    if (b.state === 'charging' || b.active) {
      px(ctx, lx + swing, 17, 4, 2, '#76e6c1');
    }
  };
  drawLeg(-15, -legSwing, '#14211c', '#2e473e');
  drawLeg(6, legSwing, '#14211c', '#2e473e');
  drawLeg(-6, legSwing, '#1e302a', '#48695e');
  drawLeg(13, -legSwing, '#1e302a', '#48695e');

  // Gaunt pale-bone ribcage & emerald-moss ceremonial cape
  ctx.fillStyle = flash ? '#ffffff' : '#13211c';
  ctx.beginPath();
  ctx.ellipse(0, -4, 23, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#ccd9d2';
  ctx.beginPath();
  ctx.ellipse(1, -5, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Carved glowing ribs inside dark hollow chest
  px(ctx, -9, -1, 18, 7, '#0d1a16');
  for (const rx of [-7, -2, 3, 7]) {
    px(ctx, rx, -1, 2, 6, '#e6f0eb');
    px(ctx, rx + 2, 1, 1, 3, '#76e6c1');
  }

  // Layered tattered forest moss shroud & glowing spore tail
  ctx.fillStyle = '#18362a';
  ctx.beginPath();
  ctx.ellipse(-3, -8, 17, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  px(ctx, -20, -9, 6, 10, '#275240');
  px(ctx, -23, -5, 5, 6, '#438567');
  px(ctx, -22, -4, 2, 2, '#9cf5d6');

  // Tall proud sculpted neck & ancient pale stag skull
  px(ctx, 7, -27, 12, 24, flash ? '#ffffff' : '#14211c');
  px(ctx, 9, -26, 9, 22, flash ? '#ffffff' : '#dde8e1');
  px(ctx, 9, -24, 3, 16, '#8fa69b');
  px(ctx, 13, -18, 3, 8, '#2b5944'); // moss collar

  px(ctx, 8, -34, 20, 13, '#101a16');
  px(ctx, 9, -32, 18, 9, flash ? '#ffffff' : '#f0f7f2');
  px(ctx, 22, -29, 5, 5, '#b8c9c0');
  px(ctx, 15, -30, 5, 4, '#0a1411');
  px(ctx, 16, -29, 3, 2, b.state === 'stunned' ? '#ffe599' : '#76e6c1');

  // Towering cathedral branching antlers with glowing hanging talismans
  ctx.strokeStyle = '#141f1a';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(11, -32);
  ctx.lineTo(2, -52);
  ctx.lineTo(-8, -62);
  ctx.moveTo(2, -52);
  ctx.lineTo(11, -60);
  ctx.moveTo(16, -32);
  ctx.lineTo(27, -51);
  ctx.lineTo(35, -59);
  ctx.moveTo(27, -51);
  ctx.lineTo(21, -65);
  ctx.stroke();

  ctx.strokeStyle = b.state === 'stunned' ? '#ffe5a3' : '#d7e3dc';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const sway = Math.sin(time * 4.5) * 2.5;
  ctx.strokeStyle = '#76e6c1';
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(2, -52);
  ctx.lineTo(2 + sway, -39);
  ctx.moveTo(27, -51);
  ctx.lineTo(27 - sway, -38);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Forehead eclipse sigil weak point
  if (b.weakExposeAmount > 0.1) {
    const pulse = 0.78 + 0.22 * Math.sin(time * 10);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(118, 230, 193, ${0.52 * b.weakExposeAmount * pulse})`;
    ctx.beginPath();
    ctx.arc(12, -20, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#76e6c1';
    ctx.globalAlpha = pulse * b.weakExposeAmount;
    ctx.beginPath();
    ctx.moveTo(12, -28);
    ctx.lineTo(20, -20);
    ctx.lineTo(12, -12);
    ctx.lineTo(4, -20);
    ctx.closePath();
    ctx.fill();
    px(ctx, 10, -22, 4, 4, '#ffffff');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ============================================================================
// NATURE 02 — THE THORNED CHOIR (Interconnected Faces, Moving Branches & Flower Core)
// ============================================================================
function drawThornedChoir16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const pulse = Math.sin(time * 2.5) * 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y + 24, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + pulse);
  ctx.scale(b.squashX, b.squashY);

  // Writhing barbed thorn limbs radiating outwards
  for (let i = 0; i < 6; i++) {
    const baseA = (i / 6) * Math.PI * 2 + Math.sin(time * 1.8 + i) * 0.18;
    const len = 36 + Math.sin(time * 3.2 + i * 1.7) * 6;
    const ex = Math.cos(baseA) * len;
    const ey = Math.sin(baseA) * len * 0.8;
    ctx.strokeStyle = '#141f19';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ex * 0.5 + Math.sin(time * 4 + i) * 5, ey * 0.5, ex, ey);
    ctx.stroke();

    ctx.strokeStyle = flash ? '#ffffff' : '#3a2b22';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Glowing emerald thorns & blossom buds along branch tips
    px(ctx, ex - 3, ey - 3, 6, 6, '#1c4031');
    px(ctx, ex - 2, ey - 2, 4, 4, '#76e6c1');
    px(ctx, ex - 1, ey - 1, 2, 2, '#e8fff7');
  }

  // Central tangled gnarled root body
  ctx.fillStyle = flash ? '#ffffff' : '#121c17';
  ctx.beginPath();
  ctx.ellipse(0, -2, 30, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#2c231c';
  ctx.beginPath();
  ctx.ellipse(0, -2, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#214534';
  ctx.beginPath();
  ctx.ellipse(0, -5, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Five eerie pale spirit-masks fused around the choir crown!
  const maskCoords: Array<[number, number, number]> = [
    [-20, -14, 0.85],
    [20, -14, 0.85],
    [-14, 12, 0.82],
    [14, 12, 0.82],
    [0, -26, 1.0],
  ];
  for (let i = 0; i < maskCoords.length; i++) {
    const [mx, my, sc] = maskCoords[i];
    const bob = Math.sin(time * 3 + i * 1.4) * 1.6;
    const w = Math.round(14 * sc);
    const h = Math.round(16 * sc);
    px(ctx, mx - w / 2 - 1, my - h / 2 - 1 + bob, w + 2, h + 2, '#101814');
    px(ctx, mx - w / 2, my - h / 2 + bob, w, h, flash ? '#ffffff' : '#d6ddd6');
    px(ctx, mx - w / 2 + 1, my - h / 2 + bob, w - 2, 3, '#f0f5ef');
    // Hollow crying eyes & chorus mouth
    px(ctx, mx - 4, my - 2 + bob, 3, 3, '#0b1411');
    px(ctx, mx + 1, my - 2 + bob, 3, 3, '#0b1411');
    px(ctx, mx - 3, my - 1 + bob, 1, 2, b.weakExposed ? '#ffe599' : '#76e6c1');
    px(ctx, mx + 2, my - 1 + bob, 1, 2, b.weakExposed ? '#ffe599' : '#76e6c1');
    px(ctx, mx - 2, my + 3 + bob, 4, 3, '#0b1411');
  }

  // Central thorny calyx opening to reveal the luminous spirit-flower weak point
  const petalSpread = b.weakExposeAmount;
  px(ctx, -11, -11, 22, 20, '#09120e');
  if (petalSpread > 0.1) {
    const glow = 0.8 + 0.2 * Math.sin(time * 11);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(118, 230, 193, ${0.55 * petalSpread * glow})`;
    ctx.beginPath();
    ctx.arc(0, -1, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Blooming glowing flower petals
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2 + time * 1.1;
      const pr = 7 * petalSpread;
      ctx.fillStyle = p % 2 === 0 ? '#76e6c1' : '#e6a8d7';
      ctx.beginPath();
      ctx.ellipse(Math.cos(pa) * pr, -1 + Math.sin(pa) * pr, 5, 3, pa, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff5c2';
    ctx.beginPath();
    ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -1, -2, 2, 2, '#ffffff');
  } else {
    // Closed barbed root cage shielding the flower
    px(ctx, -10, -9, 20, 4, '#36261d');
    px(ctx, -10, -2, 20, 4, '#473326');
    px(ctx, -10, 5, 20, 4, '#36261d');
    px(ctx, -2, -10, 4, 20, '#2a4d3a');
  }

  ctx.restore();
}

// ============================================================================
// NATURE 03 — THE ROOTBOUND SAINT (Gigantic Living Sacred Tree Humanoid)
// ============================================================================
function drawRootboundSaint16(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  x: number,
  y: number,
  time: number,
  flash: boolean
): void {
  const sway = Math.sin(time * 1.7) * 2.2;
  const defensive = b.shieldActive;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.beginPath();
  ctx.ellipse(x, y + 30, 54, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + sway);
  ctx.scale(b.squashX, b.squashY);

  // Towering cathedral crown of sacred twisting pale-bark branches & luminous canopy blossoms
  ctx.strokeStyle = '#151e18';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -46);
  ctx.lineTo(-34, -68);
  ctx.lineTo(-46, -78);
  ctx.moveTo(-34, -68);
  ctx.lineTo(-20, -82);
  ctx.moveTo(12, -46);
  ctx.lineTo(34, -68);
  ctx.lineTo(46, -78);
  ctx.moveTo(34, -68);
  ctx.lineTo(20, -82);
  ctx.moveTo(0, -50);
  ctx.lineTo(0, -84);
  ctx.stroke();

  ctx.strokeStyle = '#6c5a49';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Luminous blossom clusters along sacred crown
  const blossoms: Array<[number, number]> = [
    [-44, -76], [-22, -80], [0, -83], [22, -80], [44, -76], [-32, -64], [32, -64],
  ];
  for (let i = 0; i < blossoms.length; i++) {
    const [bx, by] = blossoms[i];
    const tw = 0.65 + 0.35 * Math.sin(time * 3 + i);
    ctx.fillStyle = '#1c4a38';
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.phase >= 3 ? '#ffe89e' : '#76e6c1';
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.arc(bx, by - 1, 4, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, bx - 1, by - 2, 2, 2, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // Flowing rooted cathedral robe & splayed root base
  ctx.fillStyle = flash ? '#ffffff' : '#131d17';
  ctx.beginPath();
  ctx.moveTo(-40, 28);
  ctx.lineTo(-26, -34);
  ctx.lineTo(26, -34);
  ctx.lineTo(40, 28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : '#3a2d24';
  ctx.beginPath();
  ctx.moveTo(-34, 25);
  ctx.lineTo(-22, -30);
  ctx.lineTo(22, -30);
  ctx.lineTo(34, 25);
  ctx.closePath();
  ctx.fill();

  // Vertical woven bark & moss liturgical stole
  px(ctx, -22, -26, 6, 48, '#234a38');
  px(ctx, 16, -26, 6, 48, '#234a38');
  px(ctx, -20, -24, 2, 44, '#509e78');
  px(ctx, 18, -24, 2, 44, '#509e78');

  // Sweeping gnarled arms (folded defensively or spread wide when offensive)
  const armSpread = defensive ? 12 : 34;
  px(ctx, -armSpread - 10, -22, 16, 32, '#241b15');
  px(ctx, -armSpread - 8, -20, 12, 28, '#4f3c2e');
  px(ctx, -armSpread - 6, -12, 8, 12, '#76e6c1');
  px(ctx, armSpread - 6, -22, 16, 32, '#241b15');
  px(ctx, armSpread - 4, -20, 12, 28, '#4f3c2e');
  px(ctx, armSpread - 2, -12, 8, 12, '#76e6c1');

  // Serene hooded wooden saint visage with glowing eyes & halo
  ctx.strokeStyle = 'rgba(118, 230, 193, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -42, 18, 0, Math.PI * 2);
  ctx.stroke();

  px(ctx, -13, -52, 26, 22, '#131b16');
  px(ctx, -11, -50, 22, 18, flash ? '#ffffff' : '#59483b');
  px(ctx, -9, -48, 18, 14, '#d9dfd6');
  px(ctx, -6, -42, 4, 3, '#0b1410');
  px(ctx, 2, -42, 4, 3, '#0b1410');
  px(ctx, -5, -41, 2, 2, b.phase >= 3 ? '#ffe89e' : '#76e6c1');
  px(ctx, 3, -41, 2, 2, b.phase >= 3 ? '#ffe89e' : '#76e6c1');

  // Luminous Sacred Seed inside chest sanctuary
  const open = Math.round(b.weakExposeAmount * 14);
  px(ctx, -14, -14, 28, 26, '#08120e');
  if (b.weakExposeAmount > 0.1 && !defensive) {
    const p = 0.8 + 0.2 * Math.sin(time * 10);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(148, 255, 212, ${0.55 * b.weakExposeAmount * p})`;
    ctx.beginPath();
    ctx.arc(0, -1, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#76e6c1';
    ctx.globalAlpha = b.weakExposeAmount;
    ctx.beginPath();
    ctx.ellipse(0, -1, 7.5 * p, 11 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.ellipse(0, -1, 4 * p, 6.5 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, -1, -3, 2, 5, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // Bark ribcage doors
  px(ctx, -15 - open, -15, 15, 28, '#1e1712');
  px(ctx, -14 - open, -14, 13, 26, '#4d3b2e');
  px(ctx, -10 - open, -10, 4, 18, '#2d5c46');
  px(ctx, 0 + open, -15, 15, 28, '#1e1712');
  px(ctx, 1 + open, -14, 13, 26, '#4d3b2e');
  px(ctx, 6 + open, -10, 4, 18, '#2d5c46');

  ctx.restore();
}
