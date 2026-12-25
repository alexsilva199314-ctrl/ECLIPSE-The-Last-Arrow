import { BossId, ElementId } from '../types';

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPedestalBase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  stoneDark: string,
  stoneMid: string,
  stoneLight: string
) {
  const half = Math.floor(width / 2);
  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(x - half - 2, y + 6, width + 4, 6);
  // Lower stepped plinth
  px(ctx, x - half - 1, y + 3, width + 2, 5, stoneDark);
  px(ctx, x - half, y + 3, width, 2, stoneMid);
  // Upper plinth
  px(ctx, x - half + 2, y - 1, width - 4, 5, stoneDark);
  px(ctx, x - half + 3, y - 1, width - 6, 2, stoneLight);
}

/**
 * 12 unique handcrafted 16-bit pixel-art memorials — one per fallen guardian.
 */
export function drawMemorialMonument16(
  ctx: CanvasRenderingContext2D,
  bossId: BossId,
  rx: number,
  ry: number,
  emergeProgress: number,
  isNear: boolean,
  time: number
) {
  const t = Math.max(0, Math.min(1, emergeProgress));
  const ease = 1 - Math.pow(1 - t, 3);
  const pulse = 0.72 + Math.sin(time * 2.5 + rx * 0.03) * 0.28;
  const cx = Math.round(rx);
  const cy = Math.round(ry);

  ctx.save();
  // Emergence clip
  if (t < 0.99) {
    ctx.beginPath();
    ctx.rect(cx - 28, cy - 36 * ease - 4, 56, 48 * ease + 14);
    ctx.clip();
  }

  // Soft aura
  const auraAlpha = (isNear ? 0.24 : 0.11) * pulse * ease;
  const auraColors: Record<BossId, string> = {
    guardian: `rgba(245, 200, 92, ${auraAlpha})`,
    matriarch: `rgba(217, 170, 92, ${auraAlpha})`,
    worldroot: `rgba(232, 198, 114, ${auraAlpha})`,
    stag: `rgba(116, 224, 146, ${auraAlpha})`,
    choir: `rgba(232, 134, 152, ${auraAlpha})`,
    saint: `rgba(164, 240, 154, ${auraAlpha})`,
    king: `rgba(98, 212, 232, ${auraAlpha})`,
    leviathan: `rgba(154, 234, 255, ${auraAlpha})`,
    tide: `rgba(238, 226, 178, ${auraAlpha})`,
    colossus: `rgba(255, 134, 62, ${auraAlpha})`,
    oracle: `rgba(255, 176, 86, ${auraAlpha})`,
    furnace: `rgba(255, 108, 48, ${auraAlpha})`,
  };
  const aura = ctx.createRadialGradient(cx, cy - 8, 2, cx, cy - 8, isNear ? 30 : 22);
  aura.addColorStop(0, auraColors[bossId]);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy - 8, isNear ? 30 : 22, 0, Math.PI * 2);
  ctx.fill();

  switch (bossId) {
    case 'guardian': {
      // Cracked Golden Crystal Altar
      drawPedestalBase(ctx, cx, cy, 24, '#1b1d28', '#34384a', '#5b6178');
      px(ctx, cx - 7, cy - 12, 14, 12, '#282c3c');
      px(ctx, cx - 6, cy - 11, 12, 10, '#3e4458');
      // Carved golden inlay
      px(ctx, cx - 5, cy - 9, 10, 1, '#9c7834');
      px(ctx, cx - 1, cy - 10, 2, 7, '#1a1d28');
      // Fractured amber crystal crown floating subtly
      const bob = Math.round(Math.sin(time * 2.1) * 1.1);
      px(ctx, cx - 4, cy - 21 + bob, 8, 9, '#9e6c1e');
      px(ctx, cx - 3, cy - 23 + bob, 6, 10, '#e3ad42');
      px(ctx, cx - 1, cy - 24 + bob, 2, 7, '#fff2b6');
      px(ctx, cx - 7, cy - 17 + bob, 2, 4, '#c78c2a');
      px(ctx, cx + 5, cy - 16 + bob, 2, 4, '#c78c2a');
      break;
    }
    case 'matriarch': {
      // Buried Crown Plinth with twin mineral ribs
      drawPedestalBase(ctx, cx, cy, 26, '#1f1c1b', '#3d3733', '#665b53');
      // Ribbed basalt cradle
      px(ctx, cx - 10, cy - 15, 3, 15, '#463f3a');
      px(ctx, cx - 9, cy - 17, 2, 4, '#70655c');
      px(ctx, cx + 7, cy - 15, 3, 15, '#463f3a');
      px(ctx, cx + 7, cy - 17, 2, 4, '#70655c');
      // Mineral heart nested in stone
      px(ctx, cx - 6, cy - 13, 12, 12, '#2d2826');
      px(ctx, cx - 4, cy - 12, 8, 9, '#8c5d26');
      px(ctx, cx - 3, cy - 11, 6, 6, '#e3a548');
      px(ctx, cx - 1, cy - 10, 2, 3, '#fff0c4');
      // Sunken crown prongs
      px(ctx, cx - 5, cy - 16, 2, 4, '#8d7a63');
      px(ctx, cx - 1, cy - 18, 2, 5, '#b59d7e');
      px(ctx, cx + 3, cy - 16, 2, 4, '#8d7a63');
      break;
    }
    case 'worldroot': {
      // Miniature Worldroot Stone & Root Shrine
      drawPedestalBase(ctx, cx, cy, 28, '#1a1b1f', '#34363c', '#595c66');
      // Intertwined petrified roots holding a split obelisk
      px(ctx, cx - 9, cy - 8, 4, 9, '#4c3e2e');
      px(ctx, cx + 5, cy - 8, 4, 9, '#4c3e2e');
      px(ctx, cx - 6, cy - 22, 12, 22, '#2c2f38');
      px(ctx, cx - 5, cy - 24, 10, 22, '#424754');
      // Golden root veins across obelisk
      px(ctx, cx - 3, cy - 21, 1, 16, '#d9ab52');
      px(ctx, cx + 2, cy - 19, 1, 14, '#d9ab52');
      px(ctx, cx - 2, cy - 14, 4, 4, '#f5d278');
      px(ctx, cx - 1, cy - 13, 2, 2, '#fff7dc');
      // Crown roots at top
      px(ctx, cx - 8, cy - 25, 3, 4, '#6e5a42');
      px(ctx, cx + 5, cy - 25, 3, 4, '#6e5a42');
      break;
    }
    case 'stag': {
      // Antlered Root Monument
      drawPedestalBase(ctx, cx, cy, 22, '#132018', '#253c2e', '#3d634b');
      // Mossy trunk pillar
      px(ctx, cx - 4, cy - 14, 8, 14, '#2f2720');
      px(ctx, cx - 3, cy - 13, 5, 12, '#483b30');
      px(ctx, cx - 4, cy - 11, 3, 4, '#3d7d4f');
      // Bleached stag skull & twin luminous antlers
      px(ctx, cx - 3, cy - 19, 6, 6, '#d6d0c0');
      px(ctx, cx - 2, cy - 17, 1, 2, '#1a291f');
      px(ctx, cx + 1, cy - 17, 1, 2, '#1a291f');
      // Left antler
      px(ctx, cx - 7, cy - 23, 4, 2, '#b9c9b2');
      px(ctx, cx - 9, cy - 27, 2, 5, '#d2e6c8');
      px(ctx, cx - 6, cy - 26, 2, 3, '#7be098');
      // Right antler
      px(ctx, cx + 3, cy - 23, 4, 2, '#b9c9b2');
      px(ctx, cx + 7, cy - 27, 2, 5, '#d2e6c8');
      px(ctx, cx + 4, cy - 26, 2, 3, '#7be098');
      break;
    }
    case 'choir': {
      // Weeping Floral Choir Stone
      drawPedestalBase(ctx, cx, cy, 24, '#18211b', '#2d3f33', '#496652');
      // Carved choir bell-arch wrapped in thorns
      px(ctx, cx - 7, cy - 19, 14, 19, '#2a362e');
      px(ctx, cx - 5, cy - 22, 10, 4, '#3e5245');
      px(ctx, cx - 4, cy - 17, 8, 12, '#161f1a');
      // Central crimson-rose blossom
      px(ctx, cx - 3, cy - 14, 6, 6, '#9c364c');
      px(ctx, cx - 2, cy - 13, 4, 4, '#e86f88');
      px(ctx, cx - 1, cy - 12, 2, 2, '#ffd6de');
      // Climbing thorns & buds
      px(ctx, cx - 9, cy - 15, 2, 9, '#234a31');
      px(ctx, cx + 7, cy - 15, 2, 9, '#234a31');
      px(ctx, cx - 10, cy - 13, 2, 2, '#d45a74');
      px(ctx, cx + 8, cy - 10, 2, 2, '#d45a74');
      break;
    }
    case 'saint': {
      // Luminous Seed Tree-Shrine
      drawPedestalBase(ctx, cx, cy, 26, '#141e16', '#283d2c', '#45664b');
      // Twisted sanctuary tree cradling the pale seed
      px(ctx, cx - 6, cy - 18, 3, 18, '#3f3429');
      px(ctx, cx + 3, cy - 18, 3, 18, '#3f3429');
      px(ctx, cx - 9, cy - 23, 18, 5, '#2b5e3b');
      px(ctx, cx - 7, cy - 26, 14, 4, '#448c57');
      px(ctx, cx - 4, cy - 28, 8, 3, '#6cc27d');
      // Floating luminous heart seed
      const bob = Math.round(Math.sin(time * 2.6) * 1.2);
      px(ctx, cx - 2, cy - 14 + bob, 4, 6, '#8ce89f');
      px(ctx, cx - 1, cy - 13 + bob, 2, 4, '#ecffef');
      break;
    }
    case 'king': {
      // Drowned Crown Reflection Pool
      drawPedestalBase(ctx, cx, cy, 26, '#121d28', '#22384c', '#3b5d7a');
      // Basin of glowing still abyssal water
      px(ctx, cx - 9, cy - 5, 18, 5, '#194a66');
      px(ctx, cx - 7, cy - 4, 14, 3, '#3c96b8');
      px(ctx, cx - 4, cy - 3, 8, 1, '#9deaff');
      // Sunken silver-teal crown resting on central stone spire
      px(ctx, cx - 3, cy - 16, 6, 12, '#2b4459');
      px(ctx, cx - 6, cy - 20, 12, 5, '#5b8299');
      px(ctx, cx - 6, cy - 23, 2, 3, '#97cce0');
      px(ctx, cx - 1, cy - 25, 2, 5, '#c7f1ff');
      px(ctx, cx + 4, cy - 23, 2, 3, '#97cce0');
      px(ctx, cx - 1, cy - 19, 2, 2, '#6cf0ff');
      break;
    }
    case 'leviathan': {
      // Glass Prism Reliquary
      drawPedestalBase(ctx, cx, cy, 24, '#111e2b', '#223c52', '#447091');
      // Curved crystalline fins framing a glass prism
      px(ctx, cx - 9, cy - 17, 3, 15, '#5998b8');
      px(ctx, cx + 6, cy - 17, 3, 15, '#5998b8');
      px(ctx, cx - 5, cy - 23, 10, 21, '#316a8c');
      px(ctx, cx - 4, cy - 25, 8, 21, '#6cc4e8');
      px(ctx, cx - 2, cy - 26, 4, 18, '#b5f0ff');
      px(ctx, cx - 1, cy - 22, 2, 9, '#ffffff');
      // Inner bioluminescent organ spark
      px(ctx, cx - 1, cy - 13, 2, 3, '#ffe49e');
      break;
    }
    case 'tide': {
      // Abyssal Tide Bowl with tiny golden star-spark
      drawPedestalBase(ctx, cx, cy, 28, '#0f1624', '#1e2c45', '#395178');
      // Sculpted wave crest arch
      px(ctx, cx - 10, cy - 16, 4, 15, '#294c70');
      px(ctx, cx + 6, cy - 16, 4, 15, '#294c70');
      px(ctx, cx - 8, cy - 22, 16, 6, '#3b6d99');
      px(ctx, cx - 5, cy - 25, 10, 3, '#7cb8e0');
      // Deep void mirror center
      px(ctx, cx - 5, cy - 15, 10, 12, '#0c1220');
      // Tiny central golden spark
      const glint = Math.sin(time * 3.4) > 0 ? 1 : 0;
      px(ctx, cx - 1, cy - 11, 2, 2, '#f7d87c');
      if (glint) {
        px(ctx, cx - 3, cy - 10, 6, 1, '#fff3cc');
        px(ctx, cx, cy - 13, 1, 6, '#fff3cc');
      }
      break;
    }
    case 'colossus': {
      // Broken-Sword Ashen Gravestone
      drawPedestalBase(ctx, cx, cy, 24, '#1f1515', '#3d2826', '#61413d');
      // Weathered obsidian slab
      px(ctx, cx - 6, cy - 16, 12, 16, '#2e2222');
      px(ctx, cx - 5, cy - 15, 10, 14, '#443230');
      // Great shattered greatsword driven into stone
      px(ctx, cx - 2, cy - 26, 4, 22, '#69666b');
      px(ctx, cx - 1, cy - 26, 2, 21, '#a6a1a8');
      px(ctx, cx - 7, cy - 21, 14, 3, '#8c5332');
      px(ctx, cx - 1, cy - 28, 2, 3, '#cf6f34');
      // Smoldering ember core at the crack
      px(ctx, cx - 2, cy - 10, 4, 3, '#ff7730');
      px(ctx, cx - 1, cy - 9, 2, 2, '#ffe082');
      break;
    }
    case 'oracle': {
      // Floating Mask Censer
      drawPedestalBase(ctx, cx, cy, 24, '#211414', '#402622', '#6b4238');
      // Brazier dish
      px(ctx, cx - 7, cy - 7, 14, 6, '#38221e');
      px(ctx, cx - 5, cy - 8, 10, 2, '#c96228');
      // Levitating golden-ash oracle mask
      const bob = Math.round(Math.sin(time * 2.4) * 1.4);
      px(ctx, cx - 5, cy - 24 + bob, 10, 12, '#7d5b44');
      px(ctx, cx - 4, cy - 25 + bob, 8, 12, '#c99c6b');
      // Mask eye slits & inner flame
      px(ctx, cx - 3, cy - 21 + bob, 2, 2, '#24110e');
      px(ctx, cx + 1, cy - 21 + bob, 2, 2, '#24110e');
      px(ctx, cx - 1, cy - 18 + bob, 2, 4, '#ff8e36');
      px(ctx, cx - 1, cy - 17 + bob, 2, 2, '#fff0b3');
      // Crown rays
      px(ctx, cx - 7, cy - 23 + bob, 2, 3, '#e39644');
      px(ctx, cx + 5, cy - 23 + bob, 2, 3, '#e39644');
      break;
    }
    case 'furnace': {
      // Extinguished Forge Altar
      drawPedestalBase(ctx, cx, cy, 28, '#1a1111', '#382220', '#5e3832');
      // Heavy iron forge ribs
      px(ctx, cx - 9, cy - 21, 18, 20, '#2a1c1b');
      px(ctx, cx - 8, cy - 22, 16, 19, '#3d2826');
      px(ctx, cx - 10, cy - 18, 20, 3, '#5c3c36');
      px(ctx, cx - 10, cy - 11, 20, 3, '#5c3c36');
      // Grated furnace mouth with last dying primordial coal
      px(ctx, cx - 5, cy - 16, 10, 11, '#140c0c');
      px(ctx, cx - 3, cy - 14, 6, 7, '#a83319');
      px(ctx, cx - 2, cy - 13, 4, 5, '#ff7326');
      px(ctx, cx - 1, cy - 12, 2, 3, '#ffe48f');
      // Vertical iron grate bars
      px(ctx, cx - 3, cy - 16, 1, 11, '#2a1c1b');
      px(ctx, cx + 2, cy - 16, 1, 11, '#2a1c1b');
      break;
    }
  }

  // Subtle floating interaction diamond when nearby
  if (isNear && ease > 0.85) {
    const iy = cy - 33 + Math.round(Math.sin(time * 4) * 1.5);
    px(ctx, cx - 2, iy, 4, 4, '#f5d278');
    px(ctx, cx - 1, iy + 1, 2, 2, '#fff9e0');
  }

  ctx.restore();
}

/**
 * 4 Elemental Hub Monuments in the Central Sanctuary.
 * Displays 0..3 lit guardian crystals/sigils; dims completely when all 12 guardians fall.
 */
export function drawElementMonument16(
  ctx: CanvasRenderingContext2D,
  element: ElementId,
  rx: number,
  ry: number,
  litTiers: number,
  extinguished: boolean,
  time: number
) {
  const cx = Math.round(rx);
  const cy = Math.round(ry);

  const palettes: Record<
    ElementId,
    {
      stoneDark: string;
      stoneMid: string;
      stoneLight: string;
      glow: string;
      core: string;
      rgb: string;
    }
  > = {
    earth: {
      stoneDark: '#1b1d26',
      stoneMid: '#373b4c',
      stoneLight: '#606782',
      glow: '#e0ad48',
      core: '#fff2be',
      rgb: '232, 186, 84',
    },
    nature: {
      stoneDark: '#141f18',
      stoneMid: '#2a4232',
      stoneLight: '#496e55',
      glow: '#62d984',
      core: '#e2ffea',
      rgb: '104, 224, 138',
    },
    water: {
      stoneDark: '#111c28',
      stoneMid: '#243c54',
      stoneLight: '#426a8f',
      glow: '#58c9e8',
      core: '#e3fbff',
      rgb: '96, 210, 240',
    },
    fire: {
      stoneDark: '#211415',
      stoneMid: '#442827',
      stoneLight: '#734540',
      glow: '#f27838',
      core: '#ffebba',
      rgb: '248, 128, 62',
    },
  };

  const p = palettes[element];
  const pulse = 0.78 + Math.sin(time * 2.4 + cx * 0.04) * 0.22;

  // Ambient aura when lit and not extinguished
  if (!extinguished && litTiers > 0) {
    const r = 18 + litTiers * 7;
    const grad = ctx.createRadialGradient(cx, cy - 16, 2, cx, cy - 16, r);
    grad.addColorStop(0, `rgba(${p.rgb}, ${(0.12 + litTiers * 0.07) * pulse})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy - 16, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Contact shadow & stepped sanctuary base
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - 14, cy + 5, 28, 7);
  px(ctx, cx - 12, cy + 1, 24, 6, p.stoneDark);
  px(ctx, cx - 11, cy + 1, 22, 2, p.stoneMid);
  px(ctx, cx - 9, cy - 3, 18, 5, p.stoneDark);
  px(ctx, cx - 8, cy - 3, 16, 2, p.stoneLight);

  // Obelisk monolith shaft
  px(ctx, cx - 7, cy - 31, 14, 29, p.stoneDark);
  px(ctx, cx - 6, cy - 32, 12, 29, extinguished ? '#22242c' : p.stoneMid);
  px(ctx, cx - 5, cy - 34, 10, 4, extinguished ? '#313440' : p.stoneLight);
  px(ctx, cx - 3, cy - 37, 6, 4, extinguished ? '#2a2d38' : p.stoneMid);
  // Chamfer highlight left edge
  px(ctx, cx - 6, cy - 31, 1, 27, extinguished ? '#383c48' : p.stoneLight);

  // Elemental crown emblem carved into top
  if (element === 'earth') {
    px(ctx, cx - 4, cy - 39, 8, 2, extinguished ? '#353844' : p.stoneLight);
    px(ctx, cx - 2, cy - 41, 4, 2, extinguished ? '#2b2e38' : p.glow);
  } else if (element === 'nature') {
    px(ctx, cx - 6, cy - 39, 3, 4, extinguished ? '#2d3330' : '#4a8559');
    px(ctx, cx + 3, cy - 39, 3, 4, extinguished ? '#2d3330' : '#4a8559');
    px(ctx, cx - 2, cy - 41, 4, 3, extinguished ? '#343b37' : p.glow);
  } else if (element === 'water') {
    px(ctx, cx - 5, cy - 38, 10, 2, extinguished ? '#2c333e' : '#5889ab');
    px(ctx, cx - 1, cy - 42, 2, 5, extinguished ? '#353c48' : p.glow);
  } else {
    px(ctx, cx - 5, cy - 39, 2, 4, extinguished ? '#382e2e' : '#9c4c34');
    px(ctx, cx + 3, cy - 39, 2, 4, extinguished ? '#382e2e' : '#9c4c34');
    px(ctx, cx - 1, cy - 42, 2, 5, extinguished ? '#3c3333' : p.glow);
  }

  // 3 tiered guardian sockets (bottom = Tier 1, middle = Tier 2, top = Tier 3)
  const tierYs = [cy - 10, cy - 19, cy - 28];
  for (let i = 0; i < 3; i++) {
    const ty = tierYs[i];
    const isLit = !extinguished && litTiers > i;
    // Recessed socket
    px(ctx, cx - 4, ty - 2, 8, 5, '#0e1017');
    if (isLit) {
      px(ctx, cx - 3, ty - 1, 6, 3, p.glow);
      px(ctx, cx - 1, ty - 1, 2, 3, p.core);
      // Side rune sparks
      px(ctx, cx - 6, ty, 1, 1, p.glow);
      px(ctx, cx + 5, ty, 1, 1, p.glow);
    } else if (extinguished) {
      // Cold ash-gray dead crystal
      px(ctx, cx - 3, ty - 1, 6, 3, '#2b2e36');
      px(ctx, cx - 1, ty, 2, 1, '#3d414d');
    } else {
      // Unlit waiting socket (subtle elemental ember pulse for the next guardian on this path)
      const isNext = i === litTiers;
      px(ctx, cx - 2, ty, 4, 1, isNext ? p.glow : '#262a38');
      if (isNext) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(time * 3.4 + i) * 0.25;
        px(ctx, cx - 3, ty - 1, 6, 3, p.glow);
        ctx.restore();
      }
    }
  }

  // Subtle diegetic cardinal guidance for unfinished elemental paths (extinguishes once all 3 bosses fall)
  if (!extinguished && litTiers < 3) {
    const dirX = element === 'nature' ? -1 : element === 'water' ? 1 : 0;
    const dirY = element === 'earth' ? -1 : element === 'fire' ? 1 : 0;
    const beaconPulse = 0.45 + Math.sin(time * 2.8 + cx * 0.05) * 0.35;

    // Gentle crown beacon halo
    ctx.save();
    const crownGrad = ctx.createRadialGradient(cx, cy - 40, 1, cx, cy - 40, 12);
    crownGrad.addColorStop(0, `rgba(${p.rgb}, ${(0.42 * beaconPulse).toFixed(3)})`);
    crownGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - 40, 12, 0, Math.PI * 2);
    ctx.fill();

    // 2 subtle drifting directional motes beckoning toward the unfinished elemental path
    for (let m = 0; m < 2; m++) {
      const cycle = (time * 0.55 + m * 0.5) % 1;
      const mx = Math.round(cx + dirX * (4 + cycle * 15) + Math.sin(time * 2.4 + m * 3.1) * (dirY !== 0 ? 2 : 0.8));
      const my = Math.round(cy - 38 + dirY * (3 + cycle * 12) - (dirY === 0 ? cycle * 6 : 0));
      const mAlpha = Math.sin(cycle * Math.PI) * 0.72;
      ctx.globalAlpha = mAlpha;
      px(ctx, mx, my, 2, 2, m === 0 ? p.core : p.glow);
    }
    ctx.restore();
  }
}

/**
 * Monumental 16-bit Ancient Throne in the hidden Throne Sanctum.
 */
export function drawAncientThrone16(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  isNear: boolean,
  time: number
) {
  const cx = Math.round(rx);
  const cy = Math.round(ry);
  const pulse = 0.65 + Math.sin(time * 1.6) * 0.35;

  // Cold pale eclipse light descending onto the throne
  const shaft = ctx.createRadialGradient(cx, cy - 18, 4, cx, cy - 10, isNear ? 58 : 44);
  shaft.addColorStop(0, `rgba(218, 214, 228, ${isNear ? 0.16 * pulse : 0.08 * pulse})`);
  shaft.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.arc(cx, cy - 12, isNear ? 58 : 44, 0, Math.PI * 2);
  ctx.fill();

  // Wide grand dais stairs
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(cx - 32, cy + 12, 64, 10);
  px(ctx, cx - 30, cy + 6, 60, 10, '#14151c');
  px(ctx, cx - 29, cy + 6, 58, 2, '#2c2e3b');
  px(ctx, cx - 24, cy + 1, 48, 7, '#1a1c26');
  px(ctx, cx - 23, cy + 1, 46, 2, '#3a3d4f');

  // Towering throne backrest with cracked eclipse crown
  px(ctx, cx - 18, cy - 42, 36, 44, '#14151c');
  px(ctx, cx - 16, cy - 40, 32, 41, '#252834');
  px(ctx, cx - 14, cy - 38, 28, 37, '#1b1d27');
  // Tall pointed side spires
  px(ctx, cx - 20, cy - 48, 5, 48, '#1f212c');
  px(ctx, cx - 19, cy - 52, 3, 6, '#3c4052');
  px(ctx, cx + 15, cy - 48, 5, 48, '#1f212c');
  px(ctx, cx + 16, cy - 52, 3, 6, '#3c4052');
  // Central eclipse halo relief carved into backrest
  px(ctx, cx - 8, cy - 34, 16, 16, '#2d3040');
  px(ctx, cx - 6, cy - 32, 12, 12, '#0d0e14');
  px(ctx, cx - 7, cy - 33, 14, 1, '#8c7a52');
  px(ctx, cx - 7, cy - 19, 14, 1, '#63563a');
  px(ctx, cx - 1, cy - 46, 2, 10, '#8c7a52');

  // Seat cushion & carved armrests
  px(ctx, cx - 15, cy - 8, 30, 10, '#2c2f3d');
  px(ctx, cx - 12, cy - 6, 24, 7, '#3f2228'); // Faded royal crimson cloth
  px(ctx, cx - 10, cy - 5, 20, 4, '#592e36');
  // Armrests
  px(ctx, cx - 19, cy - 14, 6, 16, '#2a2d3a');
  px(ctx, cx - 18, cy - 15, 5, 3, '#52576b');
  px(ctx, cx + 13, cy - 14, 6, 16, '#2a2d3a');
  px(ctx, cx + 13, cy - 15, 5, 3, '#52576b');

  // Subtle floor carpet runner leading south
  px(ctx, cx - 8, cy + 16, 16, 10, '#2a181d');
  px(ctx, cx - 6, cy + 16, 12, 10, '#3d2128');
  px(ctx, cx - 7, cy + 16, 1, 10, '#6e5c3e');
  px(ctx, cx + 6, cy + 16, 1, 10, '#6e5c3e');

  if (isNear) {
    const iy = cy - 58 + Math.round(Math.sin(time * 3) * 1.5);
    px(ctx, cx - 2, iy, 4, 4, '#d9c598');
    px(ctx, cx - 1, iy + 1, 2, 2, '#ffffff');
  }
}
