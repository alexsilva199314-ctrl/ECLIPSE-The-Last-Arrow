import { hash2D } from './math';
import type { BiomeId } from './types';
import {
  TILE_ASH,
  TILE_BRIDGE,
  TILE_FLOOR,
  TILE_GRASS,
  TILE_PATH,
  TILE_RUNE,
  TILE_SIZE,
  TILE_VOID,
  TILE_WALL,
  TILE_WATER,
} from './world';

export interface BiomePalette {
  voidBg: string;
  floorBase: string;
  floorAlt: string;
  floorDeep: string;
  floorEdge: string;
  floorMoss: string;
  floorMossBright: string;
  pathBase: string;
  pathHighlight: string;
  pathCrack: string;
  wallTop: string;
  wallCap: string;
  wallCapHighlight: string;
  wallFace: string;
  wallFaceDark: string;
  waterDeep: string;
  waterMid: string;
  waterHighlight: string;
  runeBase: string;
  runeGlow: string;
  accent: string;
  moteColor: string;
  ambientLight: string;
  fogTint: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  sanctuary: {
    voidBg: '#090c11',
    floorBase: '#252d33',
    floorAlt: '#2e373d',
    floorDeep: '#1b2227',
    floorEdge: '#151a1f',
    floorMoss: '#2f473a',
    floorMossBright: '#476e57',
    pathBase: '#3c4547',
    pathHighlight: '#5c696b',
    pathCrack: '#192024',
    wallTop: '#12161c',
    wallCap: '#39454a',
    wallCapHighlight: '#5e6f73',
    wallFace: '#232b31',
    wallFaceDark: '#13171d',
    waterDeep: '#0c1824',
    waterMid: '#172e42',
    waterHighlight: '#4e8ca8',
    runeBase: '#313a3f',
    runeGlow: '#e6c373',
    accent: '#f5a442',
    moteColor: '#f0cfa0',
    ambientLight: 'rgba(245, 180, 95, 0.16)',
    fogTint: 'rgba(10, 13, 20, 0.25)',
  },
  temple: {
    voidBg: '#080b12',
    floorBase: '#222833',
    floorAlt: '#2c3442',
    floorDeep: '#181d26',
    floorEdge: '#12161f',
    floorMoss: '#29453e',
    floorMossBright: '#406b5f',
    pathBase: '#384152',
    pathHighlight: '#5c6b82',
    pathCrack: '#161b26',
    wallTop: '#0f131c',
    wallCap: '#3b4659',
    wallCapHighlight: '#677894',
    wallFace: '#212836',
    wallFaceDark: '#121620',
    waterDeep: '#0c1b29',
    waterMid: '#1a384f',
    waterHighlight: '#62e0f5',
    runeBase: '#293345',
    runeGlow: '#e6c373',
    accent: '#e6c373',
    moteColor: '#f2d99b',
    ambientLight: 'rgba(230, 195, 115, 0.14)',
    fogTint: 'rgba(9, 13, 24, 0.28)',
  },
  forest: {
    voidBg: '#060d0b',
    floorBase: '#162921',
    floorAlt: '#1d362b',
    floorDeep: '#101f19',
    floorEdge: '#0d1914',
    floorMoss: '#264d3a',
    floorMossBright: '#3f785c',
    pathBase: '#313b34',
    pathHighlight: '#4d5c50',
    pathCrack: '#18211b',
    wallTop: '#091410',
    wallCap: '#244535',
    wallCapHighlight: '#3d6e56',
    wallFace: '#14261e',
    wallFaceDark: '#0a1410',
    waterDeep: '#0b1d1f',
    waterMid: '#193d3b',
    waterHighlight: '#76e6c1',
    runeBase: '#21382f',
    runeGlow: '#76e6c1',
    accent: '#76e6c1',
    moteColor: '#a8f7dc',
    ambientLight: 'rgba(118, 230, 193, 0.14)',
    fogTint: 'rgba(7, 20, 16, 0.27)',
  },
  cavern: {
    voidBg: '#050a12',
    floorBase: '#1b2636',
    floorAlt: '#233145',
    floorDeep: '#131b26',
    floorEdge: '#0f1621',
    floorMoss: '#234257',
    floorMossBright: '#386785',
    pathBase: '#303f52',
    pathHighlight: '#506782',
    pathCrack: '#141c29',
    wallTop: '#09101a',
    wallCap: '#2e4159',
    wallCapHighlight: '#506e91',
    wallFace: '#172436',
    wallFaceDark: '#0c131f',
    waterDeep: '#06121f',
    waterMid: '#112f4a',
    waterHighlight: '#6bc5e8',
    runeBase: '#21344a',
    runeGlow: '#6bc5e8',
    accent: '#6bc5e8',
    moteColor: '#8ad8f5',
    ambientLight: 'rgba(107, 197, 232, 0.15)',
    fogTint: 'rgba(5, 13, 25, 0.30)',
  },
  ashen: {
    voidBg: '#0d0809',
    floorBase: '#271e20',
    floorAlt: '#332628',
    floorDeep: '#1c1416',
    floorEdge: '#150f10',
    floorMoss: '#4a2822',
    floorMossBright: '#733b2e',
    pathBase: '#3d3030',
    pathHighlight: '#614d49',
    pathCrack: '#1d1212',
    wallTop: '#120a0b',
    wallCap: '#4a3431',
    wallCapHighlight: '#75534c',
    wallFace: '#291c1c',
    wallFaceDark: '#140c0c',
    waterDeep: '#1a0e0f',
    waterMid: '#521e16',
    waterHighlight: '#ff7f3f',
    runeBase: '#362323',
    runeGlow: '#ff964a',
    accent: '#ff7f3f',
    moteColor: '#ffad66',
    ambientLight: 'rgba(255, 127, 63, 0.16)',
    fogTint: 'rgba(18, 9, 11, 0.26)',
  },
  throne: {
    voidBg: '#0c0907',
    floorBase: '#4a3d2d',
    floorAlt: '#5c4c37',
    floorDeep: '#352b1f',
    floorEdge: '#241c13',
    floorMoss: '#4a6e3e',
    floorMossBright: '#689652',
    pathBase: '#7c2b35',
    pathHighlight: '#b0424c',
    pathCrack: '#291518',
    wallTop: '#292017',
    wallCap: '#8a704c',
    wallCapHighlight: '#d1b075',
    wallFace: '#4d3e2c',
    wallFaceDark: '#261d14',
    waterDeep: '#1d2d3b',
    waterMid: '#2b475e',
    waterHighlight: '#7cb5d6',
    runeBase: '#59452c',
    runeGlow: '#ffd875',
    accent: '#ffd875',
    moteColor: '#ffdf8c',
    ambientLight: 'rgba(255, 206, 110, 0.22)',
    fogTint: 'rgba(24, 15, 8, 0.14)',
  },
};

export interface SpriteBank {
  tiles: Map<string, HTMLCanvasElement>;
}

const TILE_VARIANTS = 12;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function bakeTile(biome: BiomeId, tileType: number, variant: number): HTMLCanvasElement {
  const pal = BIOME_PALETTES[biome];
  const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
  const seed = variant * 197 + tileType * 31 + biome.length * 17;

  if (tileType === TILE_VOID) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.voidBg);
    // Faint distant architectural abyssal texture on select void tiles
    if (variant === 3 || variant === 9) {
      ctx.globalAlpha = 0.08;
      px(ctx, 2, 6, 12, 1, pal.wallCap);
      px(ctx, 6, 6, 1, 8, pal.wallCap);
      ctx.globalAlpha = 1;
    }
    return c;
  }

  if (tileType === TILE_FLOOR || tileType === TILE_ASH) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.floorBase);

    // Rich 16-bit staggered ashlar stonework with chamfered bevels & shadow grooves
    const splitY = 6 + (variant % 4);
    const splitX1 = 3 + ((variant * 5) % 9);
    const splitX2 = 2 + (((variant + 4) * 7) % 10);
    const splitX3 = variant % 3 === 0 ? -1 : (splitX1 + 6) % 14;

    // Individual stone tone variation (3-step depth shading)
    if (variant % 4 === 0) {
      px(ctx, 1, 1, splitX1 - 1, splitY - 1, pal.floorAlt);
      px(ctx, splitX2 + 1, splitY + 1, TILE_SIZE - splitX2 - 1, TILE_SIZE - splitY - 1, pal.floorDeep);
    } else if (variant % 4 === 1) {
      px(ctx, splitX1 + 1, 1, TILE_SIZE - splitX1 - 1, splitY - 1, pal.floorAlt);
      px(ctx, 1, splitY + 1, splitX2 - 1, TILE_SIZE - splitY - 1, pal.floorDeep);
    } else if (variant % 4 === 2) {
      px(ctx, 1, splitY + 1, splitX2 - 1, TILE_SIZE - splitY - 1, pal.floorAlt);
      px(ctx, 1, 1, splitX1 - 1, splitY - 1, pal.floorDeep);
    } else {
      px(ctx, splitX2 + 1, splitY + 1, TILE_SIZE - splitX2 - 1, TILE_SIZE - splitY - 1, pal.floorAlt);
    }

    // Crisp top-left stone bevel highlights (16-bit sunlit rim)
    ctx.globalAlpha = 0.34;
    px(ctx, 1, 1, Math.max(1, splitX1 - 2), 1, pal.pathHighlight);
    px(ctx, splitX1 + 1, 1, Math.max(1, TILE_SIZE - splitX1 - 2), 1, pal.pathHighlight);
    px(ctx, 1, splitY + 1, Math.max(1, splitX2 - 2), 1, pal.pathHighlight);
    px(ctx, splitX2 + 1, splitY + 1, Math.max(1, TILE_SIZE - splitX2 - 2), 1, pal.pathHighlight);
    ctx.globalAlpha = 1;

    // Mortar seams & chipped corner shadows
    ctx.globalAlpha = 0.72;
    px(ctx, 0, 0, TILE_SIZE, 1, pal.floorEdge);
    px(ctx, 0, splitY, TILE_SIZE, 1, pal.floorEdge);
    px(ctx, splitX1, 0, 1, splitY, pal.floorEdge);
    px(ctx, splitX2, splitY, 1, TILE_SIZE - splitY, pal.floorEdge);
    if (splitX3 > 2 && Math.abs(splitX3 - splitX1) > 3) {
      px(ctx, splitX3, 0, 1, splitY, pal.floorEdge);
    }
    // Chipped corner bevels
    px(ctx, Math.max(1, splitX1 - 1), splitY - 1, 1, 1, pal.floorEdge);
    px(ctx, Math.min(14, splitX2 + 1), splitY + 1, 1, 1, pal.floorEdge);
    ctx.globalAlpha = 1;

    // Weathering cracks & jagged erosion lines
    if (variant === 4 || variant === 6 || variant === 10) {
      ctx.globalAlpha = 0.72;
      const cx = 3 + ((variant * 3) % 7);
      const cy = 2 + (variant % 4);
      px(ctx, cx, cy, 1, 2, pal.floorEdge);
      px(ctx, cx + 1, cy + 2, 1, 2, pal.floorEdge);
      px(ctx, cx + 2, cy + 4, 2, 1, pal.floorEdge);
      px(ctx, cx + 1, cy + 1, 1, 1, pal.pathHighlight);
      ctx.globalAlpha = 1;
    }

    // Fine 16-bit dithering speckles & weathered grit
    ctx.globalAlpha = 0.36;
    for (let i = 0; i < 8; i++) {
      const rx = Math.floor(hash2D(i, variant, seed) * 14) + 1;
      const ry = Math.floor(hash2D(variant, i, seed + 7) * 14) + 1;
      px(ctx, rx, ry, 1, 1, i % 3 === 0 ? pal.pathHighlight : pal.floorEdge);
    }
    ctx.globalAlpha = 1;

    // Creeping moss tufts, gold mineral veins (temple), ember cracks (ashen), or ancient inlays
    if (variant === 2 || variant === 5 || variant === 9) {
      const mx = Math.floor(hash2D(2, variant, seed) * 8) + 2;
      ctx.globalAlpha = 0.85;
      px(ctx, mx, splitY - 1, 4, 2, pal.floorMoss);
      px(ctx, mx + 1, splitY - 2, 2, 1, pal.floorMossBright);
      if (variant === 5) px(ctx, mx + 3, splitY + 1, 2, 1, pal.floorMoss);
      ctx.globalAlpha = 1;
    }

    if (variant === 8 && biome === 'temple') {
      // Subtle inlaid gold mineral vein in Earth stonework
      ctx.globalAlpha = 0.55;
      px(ctx, 4, 4, 2, 1, '#b89448');
      px(ctx, 6, 5, 3, 1, '#e6c373');
      px(ctx, 9, 6, 1, 1, '#fff0b3');
      ctx.globalAlpha = 1;
    }

    if (variant === 11) {
      // Carved worn eclipse relief etched into select ancient slabs
      ctx.globalAlpha = 0.24;
      px(ctx, 5, 4, 6, 1, pal.pathHighlight);
      px(ctx, 4, 5, 1, 5, pal.pathHighlight);
      px(ctx, 11, 5, 1, 5, pal.pathHighlight);
      px(ctx, 5, 10, 6, 1, pal.pathHighlight);
      px(ctx, 7, 7, 2, 1, pal.runeGlow);
      ctx.globalAlpha = 1;
    }

    if (variant === 7) {
      px(ctx, 4, 11, 2, 1, pal.pathHighlight);
      px(ctx, 11, 4, 1, 1, pal.pathHighlight);
      if (tileType === TILE_ASH) {
        ctx.globalAlpha = 0.65;
        px(ctx, 8, 9, 5, 2, '#3d2220');
        px(ctx, 9, 10, 2, 1, '#ff6e30');
        px(ctx, 10, 10, 1, 1, '#ffd97d');
        ctx.globalAlpha = 1;
      } else if (biome === 'temple' || biome === 'cavern') {
        // Shimmering puddle sheen
        ctx.globalAlpha = 0.28;
        px(ctx, 3, 4, 6, 3, pal.waterHighlight);
        px(ctx, 4, 5, 4, 1, '#dcf8ff');
        ctx.globalAlpha = 1;
      } else if (biome === 'sanctuary' || biome === 'throne') {
        ctx.globalAlpha = 0.55;
        px(ctx, 10, 11, 2, 1, '#a68d53');
        px(ctx, 3, 12, 1, 1, '#6e6353');
        ctx.globalAlpha = 1;
      }
    }
    return c;
  }

  if (tileType === TILE_PATH) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.pathBase);
    const sy = 7 + (variant % 2);
    const sx1 = 5 + ((variant * 3) % 6);
    const sx2 = 3 + (((variant + 2) * 5) % 8);
    // Individual worn paver shading
    px(ctx, 1, 1, sx1 - 1, sy - 1, pal.floorAlt);
    px(ctx, sx2 + 1, sy + 1, TILE_SIZE - sx2 - 1, TILE_SIZE - sy - 1, pal.pathBase);

    ctx.globalAlpha = 0.58;
    px(ctx, 0, 0, TILE_SIZE, 1, pal.pathCrack);
    px(ctx, 0, sy, TILE_SIZE, 1, pal.pathCrack);
    px(ctx, sx1, 0, 1, sy, pal.pathCrack);
    px(ctx, sx2, sy, 1, TILE_SIZE - sy, pal.pathCrack);
    ctx.globalAlpha = 1;

    // Crisp beveled flagstones
    px(ctx, 1, 1, Math.max(2, sx1 - 2), 1, pal.pathHighlight);
    px(ctx, sx1 + 1, 1, Math.max(2, TILE_SIZE - sx1 - 3), 1, pal.pathHighlight);
    if (variant % 2 === 0) px(ctx, 2, sy + 1, 5, 1, pal.pathHighlight);

    if (variant === 5 || variant === 6 || variant === 10) {
      ctx.globalAlpha = 0.68;
      px(ctx, 1, sy - 1, 3, 2, pal.floorMoss);
      px(ctx, 2, sy - 1, 1, 1, pal.floorMossBright);
      ctx.globalAlpha = 1;
    }

    for (let i = 0; i < 5; i++) {
      const rx = Math.floor(hash2D(i, seed, 5) * 14) + 1;
      const ry = Math.floor(hash2D(seed, i, 9) * 14) + 1;
      px(ctx, rx, ry, 1, 1, i % 2 === 0 ? pal.pathHighlight : pal.pathCrack);
    }

    // Ornate carved ceremonial runner line along worn causeways
    if (variant === 0 || variant === 4 || variant === 8) {
      ctx.globalAlpha = 0.22;
      px(ctx, 2, 4, 12, 1, pal.runeGlow);
      px(ctx, 7, 3, 2, 3, pal.runeGlow);
      ctx.globalAlpha = 1;
    }
    return c;
  }

  if (tileType === TILE_GRASS) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.floorBase);
    for (let i = 0; i < 18; i++) {
      const gx = Math.floor(hash2D(i, variant, seed) * 14);
      const gy = Math.floor(hash2D(variant, i, seed + 3) * 14);
      px(ctx, gx, gy, 2, 1, i % 3 === 0 ? pal.floorDeep : i % 2 === 0 ? pal.floorAlt : pal.floorMoss);
    }
    // Layered 16-bit grass tufts, root threads & tiny wild forest blossoms
    for (let i = 0; i < 6; i++) {
      const bx = 2 + Math.floor(hash2D(i, 4, seed) * 12);
      const by = 3 + Math.floor(hash2D(4, i, seed) * 11);
      px(ctx, bx, by, 1, 2, '#1d3d2f');
      px(ctx, bx, by - 1, 1, 2, '#34694f');
      px(ctx, bx, by - 2, 1, 1, i === 0 && variant >= 7 ? '#76e6c1' : '#529472');
    }
    if (variant === 5 || variant === 7) {
      px(ctx, 5, 9, 4, 1, '#3b281e');
      px(ctx, 6, 10, 2, 1, '#573c2c');
    }
    if (variant === 4 || variant === 10) {
      px(ctx, 11, 5, 2, 1, '#76e6c1');
      px(ctx, 11, 4, 1, 1, '#e4fff7');
    }
    if (variant === 9) {
      // Exposed gnarled forest root crossing soil
      px(ctx, 1, 11, 6, 2, '#291c15');
      px(ctx, 2, 11, 4, 1, '#473124');
    }
    return c;
  }

  if (tileType === TILE_RUNE) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.runeBase);
    px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, pal.pathBase);
    ctx.globalAlpha = 0.45;
    px(ctx, 0, 0, TILE_SIZE, 1, pal.floorEdge);
    px(ctx, 0, 0, 1, TILE_SIZE, pal.floorEdge);
    ctx.globalAlpha = 1;
    px(ctx, 2, 2, TILE_SIZE - 4, 1, pal.pathHighlight);
    // Subtle carved ceremonial border inlays
    ctx.globalAlpha = 0.22;
    px(ctx, 2, 2, 3, 1, pal.runeGlow);
    px(ctx, TILE_SIZE - 5, 2, 3, 1, pal.runeGlow);
    px(ctx, 2, TILE_SIZE - 3, 3, 1, pal.runeGlow);
    px(ctx, TILE_SIZE - 5, TILE_SIZE - 3, 3, 1, pal.runeGlow);
    if (variant % 3 === 0) {
      px(ctx, 7, 7, 2, 2, pal.runeGlow);
    }
    ctx.globalAlpha = 1;
    return c;
  }

  if (tileType === TILE_BRIDGE) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.waterDeep);
    for (let y = 0; y < TILE_SIZE; y += 4) {
      const shift = (variant + y) % 2;
      px(ctx, 0, y, TILE_SIZE, 3, y % 8 === 0 ? pal.pathBase : pal.floorAlt);
      px(ctx, shift, y, TILE_SIZE - 2, 1, pal.pathHighlight);
      px(ctx, 0, y + 3, TILE_SIZE, 1, '#090e14');
      px(ctx, 2, y + 1, 1, 1, '#1a2229');
      px(ctx, TILE_SIZE - 3, y + 1, 1, 1, '#1a2229');
    }
    // Carved side stone parapet rails
    px(ctx, 0, 0, 2, TILE_SIZE, pal.wallCap);
    px(ctx, TILE_SIZE - 2, 0, 2, TILE_SIZE, pal.wallCap);
    px(ctx, 0, 0, 1, TILE_SIZE, pal.wallCapHighlight);
    px(ctx, TILE_SIZE - 1, 0, 1, TILE_SIZE, pal.floorEdge);
    return c;
  }

  if (tileType === TILE_WALL) {
    // Rich 16-bit layered ancient temple/ruin cliff wall with overhanging cornice & carved frieze
    px(ctx, 0, 0, TILE_SIZE, 4, pal.wallTop);
    px(ctx, 0, 4, TILE_SIZE, 1, pal.wallFaceDark);
    px(ctx, 0, 5, TILE_SIZE, 3, pal.wallCap);
    px(ctx, 0, 5, TILE_SIZE, 1, pal.wallCapHighlight);
    px(ctx, 0, 8, TILE_SIZE, 6, pal.wallFace);
    px(ctx, 0, 14, TILE_SIZE, 2, pal.wallFaceDark);

    // Chiseled staggered masonry courses with bevel highlight
    const jx = 3 + ((variant * 3) % 8);
    px(ctx, jx, 8, 1, 3, pal.wallFaceDark);
    px(ctx, 0, 11, TILE_SIZE, 1, pal.wallFaceDark);
    px(ctx, ((jx + 6) % 13) + 1, 11, 1, 4, pal.wallFaceDark);
    px(ctx, 1, 8, Math.max(2, jx - 2), 1, pal.wallCap);
    px(ctx, jx + 1, 8, Math.max(2, TILE_SIZE - jx - 2), 1, pal.wallCap);
    px(ctx, 1, 12, 4, 1, pal.wallCap);

    // Hanging creeping vines/moss drapes
    if (variant === 1 || variant === 3 || variant === 6 || variant === 10) {
      const vx = 2 + ((variant * 5) % 10);
      px(ctx, vx, 4, 3, 4, pal.floorMoss);
      px(ctx, vx + 1, 8, 2, 3 + (variant % 3), pal.floorMoss);
      px(ctx, vx, 5, 1, 2, pal.floorMossBright);
      if (biome === 'forest') px(ctx, vx + 1, 10, 1, 1, '#76e6c1');
    }

    // Ancient recessed wall glyph niche or architectural relief carving
    if (variant === 5 || variant === 7) {
      px(ctx, 5, 8, 6, 5, '#0b0e14');
      px(ctx, 6, 9, 4, 3, pal.wallFaceDark);
      ctx.globalAlpha = 0.72;
      px(ctx, 7, 10, 2, 2, pal.runeGlow);
      ctx.globalAlpha = 1;
    } else if (variant === 9 || variant === 11) {
      // Carved geometric frieze motif
      px(ctx, 2, 9, 3, 1, pal.wallCapHighlight);
      px(ctx, 7, 9, 2, 1, pal.wallCapHighlight);
      px(ctx, 11, 9, 3, 1, pal.wallCapHighlight);
    }
    return c;
  }

  if (tileType === TILE_WATER) {
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, pal.waterDeep);
    ctx.globalAlpha = 0.78;
    px(ctx, 1 + (variant % 3), 2 + (variant % 2), 6, 2, pal.waterMid);
    px(ctx, 8 - (variant % 2), 9 + (variant % 2), 6, 2, pal.waterMid);
    ctx.globalAlpha = 1;
    px(ctx, 2 + (variant % 4), 3, 3, 1, pal.waterHighlight);
    if (variant % 2 === 1) {
      px(ctx, 9, 10, 3, 1, pal.waterHighlight);
    }
    if (variant === 6 || variant === 10) {
      ctx.globalAlpha = 0.45;
      px(ctx, 5, 13, 4, 1, '#d9f8ff');
      ctx.globalAlpha = 1;
    }
    return c;
  }

  return c;
}

export function createSpriteBank(): SpriteBank {
  const tiles = new Map<string, HTMLCanvasElement>();
  const biomes: BiomeId[] = ['sanctuary', 'temple', 'forest', 'cavern', 'ashen', 'throne'];
  const tileTypes = [
    TILE_VOID,
    TILE_WALL,
    TILE_FLOOR,
    TILE_PATH,
    TILE_WATER,
    TILE_BRIDGE,
    TILE_GRASS,
    TILE_ASH,
    TILE_RUNE,
  ];
  for (const b of biomes) {
    for (const t of tileTypes) {
      for (let v = 0; v < TILE_VARIANTS; v++) {
        tiles.set(`${b}_${t}_${v}`, bakeTile(b, t, v));
      }
    }
  }
  return { tiles };
}

export function getTileSprite(
  bank: SpriteBank,
  biome: BiomeId,
  tileType: number,
  tx: number,
  ty: number
): HTMLCanvasElement {
  const v = Math.floor(hash2D(tx, ty, 77) * TILE_VARIANTS) % TILE_VARIANTS;
  return bank.tiles.get(`${biome}_${tileType}_${v}`) ?? bank.tiles.get(`sanctuary_${TILE_FLOOR}_0`)!;
}
