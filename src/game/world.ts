import { hash2D, pointInRect } from './math';
import type { ArenaDef, BiomeId, BossId, PassageDef, PassageId, Prop, Rect, Vec2 } from './types';

export const TILE_SIZE = 16;
export const WORLD_COLS = 240;
export const WORLD_ROWS = 210;
export const WORLD_WIDTH = WORLD_COLS * TILE_SIZE;
export const WORLD_HEIGHT = WORLD_ROWS * TILE_SIZE;

// Tile codes
export const TILE_VOID = 0;
export const TILE_WALL = 1;
export const TILE_FLOOR = 2;
export const TILE_PATH = 3;
export const TILE_WATER = 4;
export const TILE_BRIDGE = 5;
export const TILE_GRASS = 6;
export const TILE_ASH = 7;
export const TILE_RUNE = 8;

export const SANCTUARY_CENTER: Vec2 = {
  x: 120 * TILE_SIZE,
  y: 105 * TILE_SIZE,
};

export const PLAYER_SPAWN: Vec2 = {
  x: 120 * TILE_SIZE,
  y: 111 * TILE_SIZE,
};

export const THRONE_POS: Vec2 = {
  x: 163 * TILE_SIZE,
  y: 64 * TILE_SIZE,
};

export const THRONE_SANCTUM_ENTRANCE: Vec2 = {
  x: 163 * TILE_SIZE,
  y: 77 * TILE_SIZE,
};

// Dedicated enclosed Boss Rush Preparation Temple (southwest sanctuary, isolated from campaign)
export const BOSS_RUSH_TEMPLE_CENTER: Vec2 = {
  x: 37 * TILE_SIZE,
  y: 166 * TILE_SIZE,
};

export const BOSS_RUSH_TEMPLE_SPAWN: Vec2 = {
  x: 37 * TILE_SIZE,
  y: 170 * TILE_SIZE,
};

export const BOSS_RUSH_TEMPLE_ALTAR: Vec2 = {
  x: 37 * TILE_SIZE,
  y: 162 * TILE_SIZE + 8,
};

// Dedicated enclosed Combat Tutorial Chamber (southeast sanctuary, isolated from campaign)
export const TUTORIAL_ARENA_CENTER: Vec2 = {
  x: 199 * TILE_SIZE,
  y: 166 * TILE_SIZE,
};

export const TUTORIAL_PLAYER_SPAWN: Vec2 = {
  x: 199 * TILE_SIZE,
  y: 170.5 * TILE_SIZE,
};

export const TUTORIAL_SENTINEL_HOME: Vec2 = {
  x: 199 * TILE_SIZE,
  y: 164 * TILE_SIZE,
};

export const BIOME_LABELS: Record<BiomeId, { name: string; subtitle: string }> = {
  sanctuary: { name: 'Your Tomb', subtitle: 'Where You Slept Beneath the Eclipse' },
  temple: { name: 'Sunken Temple', subtitle: 'Path of Earth & Silent Stone' },
  forest: { name: 'Forgotten Forest', subtitle: 'Path of Nature & Ancient Roots' },
  cavern: { name: 'Hollow Caverns', subtitle: 'Path of Water & Drowned Depths' },
  ashen: { name: 'Ashen Sanctuary', subtitle: 'Path of Fire & Dying Cinders' },
  throne: { name: 'Throne of the Eclipse', subtitle: 'Above the Silent World' },
};

function rectTiles(tx: number, ty: number, tw: number, th: number): Rect {
  return {
    x: tx * TILE_SIZE,
    y: ty * TILE_SIZE,
    w: tw * TILE_SIZE,
    h: th * TILE_SIZE,
  };
}

export const ARENAS: Record<BossId, ArenaDef> = {
  // === EARTH PATH (NORTH) ===
  guardian: {
    id: 'guardian',
    element: 'earth',
    tier: 1,
    name: 'The Ancient Guardian',
    epithet: 'Sentinel of the Sunken Temple',
    biome: 'temple',
    bounds: rectTiles(104, 55, 32, 21),
    center: { x: 120 * TILE_SIZE, y: 65 * TILE_SIZE },
    gateRect: rectTiles(116, 75, 8, 2),
    gateSide: 'south',
    entryTrigger: rectTiles(108, 59, 24, 14),
    spawnPos: { x: 120 * TILE_SIZE, y: 81 * TILE_SIZE },
  },
  matriarch: {
    id: 'matriarch',
    element: 'earth',
    tier: 2,
    name: 'The Buried Matriarch',
    epithet: 'Keeper of Fractured Stratum',
    biome: 'temple',
    bounds: rectTiles(105, 27, 30, 21),
    center: { x: 120 * TILE_SIZE, y: 37 * TILE_SIZE },
    gateRect: rectTiles(116, 47, 8, 2),
    gateSide: 'south',
    entryTrigger: rectTiles(109, 30, 22, 14),
    spawnPos: { x: 120 * TILE_SIZE, y: 50.5 * TILE_SIZE },
  },
  worldroot: {
    id: 'worldroot',
    element: 'earth',
    tier: 3,
    name: 'The Worldroot Titan',
    epithet: 'Pillar of the Sunken Foundations',
    biome: 'temple',
    bounds: rectTiles(102, 2, 36, 19),
    center: { x: 120 * TILE_SIZE, y: 11.5 * TILE_SIZE },
    gateRect: rectTiles(116, 20, 8, 2),
    gateSide: 'south',
    entryTrigger: rectTiles(106, 5, 28, 13),
    spawnPos: { x: 120 * TILE_SIZE, y: 23.5 * TILE_SIZE },
  },

  // === NATURE PATH (WEST) ===
  stag: {
    id: 'stag',
    element: 'nature',
    tier: 1,
    name: 'The Hollow Stag',
    epithet: 'Sovereign of the Forgotten Forest',
    biome: 'forest',
    bounds: rectTiles(59, 92, 27, 26),
    center: { x: 72.5 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(86, 101, 2, 8),
    gateSide: 'east',
    entryTrigger: rectTiles(64, 96, 17, 18),
    spawnPos: { x: 90.5 * TILE_SIZE, y: 105 * TILE_SIZE },
  },
  choir: {
    id: 'choir',
    element: 'nature',
    tier: 2,
    name: 'The Thorned Choir',
    epithet: 'Cantors of the Bleeding Bramble',
    biome: 'forest',
    bounds: rectTiles(30, 92, 24, 26),
    center: { x: 41.5 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(54, 101, 2, 8),
    gateSide: 'east',
    entryTrigger: rectTiles(34, 96, 15, 18),
    spawnPos: { x: 56.8 * TILE_SIZE, y: 105 * TILE_SIZE },
  },
  saint: {
    id: 'saint',
    element: 'nature',
    tier: 3,
    name: 'The Rootbound Saint',
    epithet: 'Vessel of the Primordial Seed',
    biome: 'forest',
    bounds: rectTiles(2, 91, 23, 28),
    center: { x: 13 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(25, 101, 2, 8),
    gateSide: 'east',
    entryTrigger: rectTiles(5, 95, 16, 20),
    spawnPos: { x: 27.8 * TILE_SIZE, y: 105 * TILE_SIZE },
  },

  // === WATER PATH (EAST) ===
  king: {
    id: 'king',
    element: 'water',
    tier: 1,
    name: 'The Drowned King',
    epithet: 'Monarch of the Hollow Caverns',
    biome: 'cavern',
    bounds: rectTiles(155, 91, 27, 28),
    center: { x: 168.5 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(154, 101, 2, 8),
    gateSide: 'west',
    entryTrigger: rectTiles(159, 95, 19, 20),
    spawnPos: { x: 150 * TILE_SIZE, y: 105 * TILE_SIZE },
  },
  leviathan: {
    id: 'leviathan',
    element: 'water',
    tier: 2,
    name: 'The Leviathan of Glass',
    epithet: 'Serpent of the Mirror Abyss',
    biome: 'cavern',
    bounds: rectTiles(188, 92, 23, 26),
    center: { x: 199.5 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(186, 101, 2, 8),
    gateSide: 'west',
    entryTrigger: rectTiles(191, 96, 17, 18),
    spawnPos: { x: 184.5 * TILE_SIZE, y: 105 * TILE_SIZE },
  },
  tide: {
    id: 'tide',
    element: 'water',
    tier: 3,
    name: 'The Nameless Tide',
    epithet: 'Memory of the First Ocean',
    biome: 'cavern',
    bounds: rectTiles(216, 91, 22, 28),
    center: { x: 227 * TILE_SIZE, y: 105 * TILE_SIZE },
    gateRect: rectTiles(215, 101, 2, 8),
    gateSide: 'west',
    entryTrigger: rectTiles(219, 95, 16, 20),
    spawnPos: { x: 213.5 * TILE_SIZE, y: 105 * TILE_SIZE },
  },

  // === FIRE PATH (SOUTH) ===
  colossus: {
    id: 'colossus',
    element: 'fire',
    tier: 1,
    name: 'The Ashen Colossus',
    epithet: 'Warden of the Eclipsed Gate',
    biome: 'ashen',
    bounds: rectTiles(104, 133, 32, 22),
    center: { x: 120 * TILE_SIZE, y: 144 * TILE_SIZE },
    gateRect: rectTiles(116, 132, 8, 2),
    gateSide: 'north',
    entryTrigger: rectTiles(108, 137, 24, 15),
    spawnPos: { x: 120 * TILE_SIZE, y: 128 * TILE_SIZE },
  },
  oracle: {
    id: 'oracle',
    element: 'fire',
    tier: 2,
    name: 'The Cinder Oracle',
    epithet: 'Prophet of the Dying Flame',
    biome: 'ashen',
    bounds: rectTiles(105, 160, 30, 21),
    center: { x: 120 * TILE_SIZE, y: 170.5 * TILE_SIZE },
    gateRect: rectTiles(116, 159, 8, 2),
    gateSide: 'north',
    entryTrigger: rectTiles(109, 163, 22, 15),
    spawnPos: { x: 120 * TILE_SIZE, y: 157.5 * TILE_SIZE },
  },
  furnace: {
    id: 'furnace',
    element: 'fire',
    tier: 3,
    name: 'The Last Furnace',
    epithet: 'Heart of the Primordial Sun',
    biome: 'ashen',
    bounds: rectTiles(102, 185, 36, 23),
    center: { x: 120 * TILE_SIZE, y: 196.5 * TILE_SIZE },
    gateRect: rectTiles(116, 184, 8, 2),
    gateSide: 'north',
    entryTrigger: rectTiles(106, 188, 28, 17),
    spawnPos: { x: 120 * TILE_SIZE, y: 183.2 * TILE_SIZE },
  },
};

export const PASSAGES: Record<PassageId, PassageDef> = {
  earth_1_2: {
    id: 'earth_1_2',
    element: 'earth',
    requiredBosses: ['guardian'],
    rect: rectTiles(116, 53, 8, 2),
    orientation: 'horizontal',
    biome: 'temple',
  },
  earth_2_3: {
    id: 'earth_2_3',
    element: 'earth',
    requiredBosses: ['matriarch'],
    rect: rectTiles(116, 25, 8, 2),
    orientation: 'horizontal',
    biome: 'temple',
  },
  nature_1_2: {
    id: 'nature_1_2',
    element: 'nature',
    requiredBosses: ['stag'],
    rect: rectTiles(57, 101, 2, 8),
    orientation: 'vertical',
    biome: 'forest',
  },
  nature_2_3: {
    id: 'nature_2_3',
    element: 'nature',
    requiredBosses: ['choir'],
    rect: rectTiles(29, 101, 2, 8),
    orientation: 'vertical',
    biome: 'forest',
  },
  water_1_2: {
    id: 'water_1_2',
    element: 'water',
    requiredBosses: ['king'],
    rect: rectTiles(182, 101, 2, 8),
    orientation: 'vertical',
    biome: 'cavern',
  },
  water_2_3: {
    id: 'water_2_3',
    element: 'water',
    requiredBosses: ['leviathan'],
    rect: rectTiles(211, 101, 2, 8),
    orientation: 'vertical',
    biome: 'cavern',
  },
  fire_1_2: {
    id: 'fire_1_2',
    element: 'fire',
    requiredBosses: ['colossus'],
    rect: rectTiles(116, 155, 8, 2),
    orientation: 'horizontal',
    biome: 'ashen',
  },
  fire_2_3: {
    id: 'fire_2_3',
    element: 'fire',
    requiredBosses: ['oracle'],
    rect: rectTiles(116, 181, 8, 2),
    orientation: 'horizontal',
    biome: 'ashen',
  },
  throne_gate: {
    id: 'throne_gate',
    element: 'eclipse',
    requiredBosses: [
      'guardian', 'matriarch', 'worldroot',
      'stag', 'choir', 'saint',
      'king', 'leviathan', 'tide',
      'colossus', 'oracle', 'furnace',
    ],
    rect: rectTiles(132, 90, 6, 2),
    orientation: 'horizontal',
    biome: 'throne',
  },
};

export interface WorldData {
  tiles: Uint8Array;
  biomes: BiomeId[];
  props: Prop[];
  arenas: Record<BossId, ArenaDef>;
  passages: Record<PassageId, PassageDef>;
  sealedBossId: BossId | null;
  sealedGateProgress: number;
  unlockedPassages: PassageId[];
}

function idx(tx: number, ty: number): number {
  return ty * WORLD_COLS + tx;
}

function fillRectTiles(
  tiles: Uint8Array,
  biomes: BiomeId[],
  x0: number,
  y0: number,
  w: number,
  h: number,
  tile: number,
  biome: BiomeId
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x >= 0 && x < WORLD_COLS && y >= 0 && y < WORLD_ROWS) {
        const i = idx(x, y);
        tiles[i] = tile;
        biomes[i] = biome;
      }
    }
  }
}

function fillEllipseTiles(
  tiles: Uint8Array,
  biomes: BiomeId[],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tile: number,
  biome: BiomeId
): void {
  const x0 = Math.max(1, Math.floor(cx - rx - 1));
  const x1 = Math.min(WORLD_COLS - 2, Math.ceil(cx + rx + 1));
  const y0 = Math.max(1, Math.floor(cy - ry - 1));
  const y1 = Math.min(WORLD_ROWS - 2, Math.ceil(cy + ry + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        const i = idx(x, y);
        tiles[i] = tile;
        biomes[i] = biome;
      }
    }
  }
}

function addWallBorder(tiles: Uint8Array, biomes: BiomeId[]): void {
  const copy = new Uint8Array(tiles);
  const bCopy = [...biomes];
  for (let y = 1; y < WORLD_ROWS - 1; y++) {
    for (let x = 1; x < WORLD_COLS - 1; x++) {
      const i = idx(x, y);
      if (copy[i] !== TILE_VOID) continue;
      let neighborBiome: BiomeId | null = null;
      for (let dy = -1; dy <= 1 && !neighborBiome; dy++) {
        for (let dx = -1; dx <= 1 && !neighborBiome; dx++) {
          const ni = idx(x + dx, y + dy);
          const n = copy[ni];
          if (n !== TILE_VOID && n !== TILE_WALL) {
            neighborBiome = bCopy[ni];
          }
        }
      }
      if (neighborBiome) {
        tiles[i] = TILE_WALL;
        biomes[i] = neighborBiome;
      }
    }
  }
}

export function createWorld(): WorldData {
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const biomes: BiomeId[] = new Array<BiomeId>(WORLD_COLS * WORLD_ROWS).fill('sanctuary');
  const props: Prop[] = [];
  let propId = 0;

  const pushProp = (p: Omit<Prop, 'id'>) => {
    props.push({ ...p, id: `p_${propId++}` });
  };

  // =========================================================================
  // 1. CENTRAL SANCTUARY HUB
  // =========================================================================
  fillRectTiles(tiles, biomes, 106, 94, 28, 22, TILE_FLOOR, 'sanctuary');
  fillEllipseTiles(tiles, biomes, 120, 105, 14.5, 11.5, TILE_FLOOR, 'sanctuary');
  fillRectTiles(tiles, biomes, 118, 93, 4, 24, TILE_PATH, 'sanctuary');
  fillRectTiles(tiles, biomes, 105, 103, 30, 4, TILE_PATH, 'sanctuary');
  fillEllipseTiles(tiles, biomes, 120, 105, 4.2, 4.2, TILE_RUNE, 'sanctuary');

  // NE Sanctuary terrace leading to the sealed Ancient Throne passage
  fillRectTiles(tiles, biomes, 130, 93, 7, 5, TILE_FLOOR, 'sanctuary');
  fillRectTiles(tiles, biomes, 132, 93, 4, 4, TILE_PATH, 'sanctuary');

  // =========================================================================
  // 2. EARTH PATH (NORTH — SUNKEN TEMPLE, 3 GUARDIANS)
  // =========================================================================
  // Causeway 1 (Hub -> Guardian)
  fillRectTiles(tiles, biomes, 117, 75, 6, 20, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 118, 75, 4, 20, TILE_PATH, 'temple');
  // East secret alcove
  fillRectTiles(tiles, biomes, 123, 80, 8, 5, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 123, 82, 6, 2, TILE_PATH, 'temple');
  // West secret vestibule
  fillRectTiles(tiles, biomes, 108, 80, 9, 6, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 110, 82, 7, 2, TILE_PATH, 'temple');
  fillEllipseTiles(tiles, biomes, 110, 83, 2.2, 2.0, TILE_RUNE, 'temple');
  // Pre-arena monolith recess (separated from guardian threshold by solid wall)
  fillRectTiles(tiles, biomes, 114, 78, 3, 3, TILE_FLOOR, 'temple');

  // Arena 1: The Ancient Guardian
  fillRectTiles(tiles, biomes, 104, 55, 32, 21, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 105, 56, 2, 19, TILE_WATER, 'temple');
  fillRectTiles(tiles, biomes, 133, 56, 2, 19, TILE_WATER, 'temple');
  fillRectTiles(tiles, biomes, 118, 55, 4, 21, TILE_PATH, 'temple');
  fillEllipseTiles(tiles, biomes, 120, 65, 5, 4.2, TILE_RUNE, 'temple');

  // Passage earth_1_2 (Guardian -> Matriarch)
  fillRectTiles(tiles, biomes, 117, 47, 6, 9, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 118, 47, 4, 9, TILE_PATH, 'temple');
  fillRectTiles(tiles, biomes, 123, 50, 7, 2, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 123, 50, 5, 2, TILE_PATH, 'temple');

  // Arena 2: The Buried Matriarch
  fillRectTiles(tiles, biomes, 105, 27, 30, 21, TILE_FLOOR, 'temple');
  fillEllipseTiles(tiles, biomes, 120, 37, 13.5, 9.5, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 118, 27, 4, 21, TILE_PATH, 'temple');
  fillEllipseTiles(tiles, biomes, 120, 37, 5.2, 4.5, TILE_RUNE, 'temple');

  // Passage earth_2_3 (Matriarch -> Worldroot)
  fillRectTiles(tiles, biomes, 117, 20, 6, 8, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 118, 20, 4, 8, TILE_PATH, 'temple');
  fillRectTiles(tiles, biomes, 110, 23, 7, 2, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 112, 23, 5, 2, TILE_PATH, 'temple');

  // Arena 3: The Worldroot Titan
  fillRectTiles(tiles, biomes, 102, 2, 36, 19, TILE_FLOOR, 'temple');
  fillRectTiles(tiles, biomes, 103, 3, 2, 17, TILE_WATER, 'temple');
  fillRectTiles(tiles, biomes, 135, 3, 2, 17, TILE_WATER, 'temple');
  fillRectTiles(tiles, biomes, 118, 4, 4, 17, TILE_PATH, 'temple');
  fillEllipseTiles(tiles, biomes, 120, 11.5, 6.2, 5.0, TILE_RUNE, 'temple');

  // =========================================================================
  // 3. NATURE PATH (WEST — FORGOTTEN FOREST, 3 GUARDIANS)
  // =========================================================================
  // Trail 1 (Hub -> Stag)
  fillRectTiles(tiles, biomes, 84, 102, 23, 6, TILE_GRASS, 'forest');
  fillRectTiles(tiles, biomes, 84, 104, 23, 2, TILE_PATH, 'forest');
  // North spirit grove
  fillRectTiles(tiles, biomes, 91, 94, 7, 9, TILE_GRASS, 'forest');
  fillEllipseTiles(tiles, biomes, 94.5, 95, 4.2, 3.2, TILE_GRASS, 'forest');
  // South moss shrine
  fillRectTiles(tiles, biomes, 91, 108, 7, 7, TILE_GRASS, 'forest');
  fillEllipseTiles(tiles, biomes, 94.5, 113, 3.8, 2.8, TILE_RUNE, 'forest');
  // Pre-arena monolith recess (safely separated from Stag gate)
  fillRectTiles(tiles, biomes, 88, 98, 3, 4, TILE_GRASS, 'forest');

  // Arena 1: The Hollow Stag
  fillEllipseTiles(tiles, biomes, 72.5, 105, 13.5, 13.0, TILE_GRASS, 'forest');
  fillEllipseTiles(tiles, biomes, 72.5, 105, 4.2, 4.2, TILE_RUNE, 'forest');
  fillRectTiles(tiles, biomes, 59, 104, 27, 2, TILE_PATH, 'forest');

  // Passage nature_1_2 (Stag -> Choir)
  fillRectTiles(tiles, biomes, 52, 102, 9, 6, TILE_GRASS, 'forest');
  fillRectTiles(tiles, biomes, 52, 104, 9, 2, TILE_PATH, 'forest');
  fillRectTiles(tiles, biomes, 56, 97, 1, 5, TILE_GRASS, 'forest');

  // Arena 2: The Thorned Choir
  fillEllipseTiles(tiles, biomes, 41.5, 105, 12.2, 12.8, TILE_GRASS, 'forest');
  fillEllipseTiles(tiles, biomes, 41.5, 105, 4.5, 4.5, TILE_RUNE, 'forest');
  fillRectTiles(tiles, biomes, 30, 104, 23, 2, TILE_PATH, 'forest');

  // Passage nature_2_3 (Choir -> Saint)
  fillRectTiles(tiles, biomes, 22, 102, 9, 6, TILE_GRASS, 'forest');
  fillRectTiles(tiles, biomes, 22, 104, 9, 2, TILE_PATH, 'forest');
  fillRectTiles(tiles, biomes, 27, 108, 2, 5, TILE_GRASS, 'forest');

  // Arena 3: The Rootbound Saint
  fillEllipseTiles(tiles, biomes, 13, 105, 11.4, 13.6, TILE_GRASS, 'forest');
  fillEllipseTiles(tiles, biomes, 13, 105, 5.2, 5.2, TILE_RUNE, 'forest');
  fillRectTiles(tiles, biomes, 13, 104, 11, 2, TILE_PATH, 'forest');

  // =========================================================================
  // 4. WATER PATH (EAST — HOLLOW CAVERNS, 3 GUARDIANS)
  // =========================================================================
  // Causeway 1 (Hub -> King)
  fillRectTiles(tiles, biomes, 134, 102, 22, 6, TILE_FLOOR, 'cavern');
  fillRectTiles(tiles, biomes, 134, 104, 22, 2, TILE_BRIDGE, 'cavern');
  // South relic ledge
  fillRectTiles(tiles, biomes, 143, 108, 7, 7, TILE_FLOOR, 'cavern');
  fillRectTiles(tiles, biomes, 145, 108, 3, 6, TILE_PATH, 'cavern');
  // North sunken crypt
  fillRectTiles(tiles, biomes, 143, 94, 7, 8, TILE_FLOOR, 'cavern');
  fillRectTiles(tiles, biomes, 146, 95, 2, 7, TILE_PATH, 'cavern');
  fillEllipseTiles(tiles, biomes, 146.5, 95, 2.4, 2.0, TILE_RUNE, 'cavern');
  // Pre-arena monolith recess (safely separated from King gate)
  fillRectTiles(tiles, biomes, 150, 98, 3, 4, TILE_FLOOR, 'cavern');

  // Arena 1: The Drowned King
  fillEllipseTiles(tiles, biomes, 168.5, 105, 14.5, 14.0, TILE_WATER, 'cavern');
  fillEllipseTiles(tiles, biomes, 168.5, 105, 12.2, 11.6, TILE_FLOOR, 'cavern');
  fillEllipseTiles(tiles, biomes, 168.5, 105, 5.0, 4.5, TILE_WATER, 'cavern');
  fillRectTiles(tiles, biomes, 155, 103, 10, 4, TILE_BRIDGE, 'cavern');
  fillRectTiles(tiles, biomes, 173, 103, 10, 4, TILE_BRIDGE, 'cavern');
  fillEllipseTiles(tiles, biomes, 168.5, 96, 3.2, 2.4, TILE_RUNE, 'cavern');
  fillEllipseTiles(tiles, biomes, 168.5, 114, 3.2, 2.4, TILE_RUNE, 'cavern');

  // Passage water_1_2 (King -> Leviathan)
  fillRectTiles(tiles, biomes, 181, 102, 8, 6, TILE_FLOOR, 'cavern');
  fillRectTiles(tiles, biomes, 181, 104, 8, 2, TILE_BRIDGE, 'cavern');
  fillRectTiles(tiles, biomes, 184, 97, 2, 5, TILE_FLOOR, 'cavern');

  // Arena 2: The Leviathan of Glass
  fillEllipseTiles(tiles, biomes, 199.5, 105, 12.2, 13.0, TILE_WATER, 'cavern');
  fillEllipseTiles(tiles, biomes, 199.5, 105, 10.6, 11.4, TILE_FLOOR, 'cavern');
  fillEllipseTiles(tiles, biomes, 199.5, 105, 3.5, 3.2, TILE_WATER, 'cavern');
  fillRectTiles(tiles, biomes, 188, 103, 9, 4, TILE_BRIDGE, 'cavern');
  fillRectTiles(tiles, biomes, 202, 103, 10, 4, TILE_BRIDGE, 'cavern');
  fillEllipseTiles(tiles, biomes, 199.5, 96, 2.8, 2.2, TILE_RUNE, 'cavern');
  fillEllipseTiles(tiles, biomes, 199.5, 114, 2.8, 2.2, TILE_RUNE, 'cavern');

  // Passage water_2_3 (Leviathan -> Tide)
  fillRectTiles(tiles, biomes, 210, 102, 7, 6, TILE_FLOOR, 'cavern');
  fillRectTiles(tiles, biomes, 210, 104, 7, 2, TILE_BRIDGE, 'cavern');
  fillRectTiles(tiles, biomes, 213, 108, 2, 5, TILE_FLOOR, 'cavern');

  // Arena 3: The Nameless Tide
  fillEllipseTiles(tiles, biomes, 227, 105, 11.4, 13.6, TILE_WATER, 'cavern');
  fillEllipseTiles(tiles, biomes, 227, 105, 10.2, 12.2, TILE_FLOOR, 'cavern');
  fillEllipseTiles(tiles, biomes, 227, 105, 3.2, 3.0, TILE_WATER, 'cavern');
  fillRectTiles(tiles, biomes, 216, 103, 9, 4, TILE_BRIDGE, 'cavern');
  fillEllipseTiles(tiles, biomes, 227, 96, 3.0, 2.2, TILE_RUNE, 'cavern');
  fillEllipseTiles(tiles, biomes, 227, 114, 3.0, 2.2, TILE_RUNE, 'cavern');

  // =========================================================================
  // 5. FIRE PATH (SOUTH — ASHEN SANCTUARY, 3 GUARDIANS)
  // =========================================================================
  // Approach 1 (Hub -> Colossus)
  fillRectTiles(tiles, biomes, 117, 116, 6, 18, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 118, 116, 4, 18, TILE_PATH, 'ashen');
  // West ember shrine
  fillRectTiles(tiles, biomes, 108, 121, 9, 6, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 110, 123, 7, 2, TILE_PATH, 'ashen');
  // East vigil chamber
  fillRectTiles(tiles, biomes, 123, 121, 9, 6, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 123, 123, 7, 2, TILE_PATH, 'ashen');
  fillEllipseTiles(tiles, biomes, 130, 124, 2.2, 2.0, TILE_RUNE, 'ashen');
  // Pre-arena monolith recess (safely separated from Colossus gate)
  fillRectTiles(tiles, biomes, 114, 127, 3, 4, TILE_ASH, 'ashen');

  // Arena 1: The Ashen Colossus
  fillRectTiles(tiles, biomes, 104, 133, 32, 22, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 144, 15.5, 10.5, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 144, 5.0, 4.2, TILE_RUNE, 'ashen');
  fillRectTiles(tiles, biomes, 118, 133, 4, 22, TILE_PATH, 'ashen');

  // Passage fire_1_2 (Colossus -> Oracle)
  fillRectTiles(tiles, biomes, 117, 154, 6, 7, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 118, 154, 4, 7, TILE_PATH, 'ashen');
  fillRectTiles(tiles, biomes, 123, 157, 7, 2, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 123, 157, 5, 2, TILE_PATH, 'ashen');

  // Arena 2: The Cinder Oracle
  fillRectTiles(tiles, biomes, 105, 160, 30, 21, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 170.5, 14.0, 9.8, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 170.5, 4.8, 4.4, TILE_RUNE, 'ashen');
  fillRectTiles(tiles, biomes, 118, 160, 4, 21, TILE_PATH, 'ashen');

  // Passage fire_2_3 (Oracle -> Furnace)
  fillRectTiles(tiles, biomes, 117, 180, 6, 6, TILE_ASH, 'ashen');
  fillRectTiles(tiles, biomes, 118, 180, 4, 6, TILE_PATH, 'ashen');
  fillRectTiles(tiles, biomes, 110, 182, 7, 2, TILE_ASH, 'ashen');

  // Arena 3: The Last Furnace
  fillRectTiles(tiles, biomes, 102, 185, 36, 23, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 196.5, 17.0, 11.0, TILE_ASH, 'ashen');
  fillEllipseTiles(tiles, biomes, 120, 196.5, 6.0, 5.0, TILE_RUNE, 'ashen');
  fillRectTiles(tiles, biomes, 118, 185, 4, 11, TILE_PATH, 'ashen');

  // =========================================================================
  // 6. SECRET THRONE SANCTUM (OPENS WHEN ALL 12 GUARDIANS FALL)
  // =========================================================================
  // North-east sealed passage from Sanctuary Hub
  fillRectTiles(tiles, biomes, 133, 83, 4, 12, TILE_FLOOR, 'throne');
  fillRectTiles(tiles, biomes, 134, 83, 2, 12, TILE_PATH, 'throne');
  // Long silent eastern viaduct
  fillRectTiles(tiles, biomes, 133, 83, 32, 4, TILE_FLOOR, 'throne');
  fillRectTiles(tiles, biomes, 134, 84, 30, 2, TILE_PATH, 'throne');
  // Grand ascent into Throne Sanctum
  fillRectTiles(tiles, biomes, 161, 78, 4, 8, TILE_FLOOR, 'throne');
  fillRectTiles(tiles, biomes, 162, 78, 2, 8, TILE_PATH, 'throne');
  // Ancient Throne Sanctum overlooking the ruined abyss
  fillRectTiles(tiles, biomes, 150, 56, 26, 24, TILE_FLOOR, 'throne');
  fillEllipseTiles(tiles, biomes, 163, 68, 12.5, 11.5, TILE_FLOOR, 'throne');
  fillRectTiles(tiles, biomes, 161, 64, 4, 16, TILE_PATH, 'throne');
  fillEllipseTiles(tiles, biomes, 163, 64, 4.5, 3.8, TILE_RUNE, 'throne');

  // =========================================================================
  // 7. BOSS RUSH PREPARATION TEMPLE (TRIAL SHRINE — STANDALONE SANCTUARY)
  // =========================================================================
  // Enclosed, vibrant sanctuary where players prepare, adjust touch/audio, test
  // their bow on resonance bells, and activate the Eclipse Trial Altar to start.
  fillRectTiles(tiles, biomes, 27, 159, 20, 15, TILE_FLOOR, 'sanctuary');
  fillEllipseTiles(tiles, biomes, 37, 166.5, 9.5, 7.2, TILE_FLOOR, 'sanctuary');
  // Central ceremonial aisle leading straight from spawn up to the Trial Altar
  fillRectTiles(tiles, biomes, 35, 161, 4, 12, TILE_PATH, 'sanctuary');
  // Rune circle framing the Awakening Altar at the north dais
  fillEllipseTiles(tiles, biomes, 37, 162.5, 3.4, 2.8, TILE_RUNE, 'sanctuary');

  // =========================================================================
  // 8. COMBAT TUTORIAL CHAMBER (AWAKENING TRIAL — ISOLATED SOUTHEAST CHAMBER)
  // =========================================================================
  fillRectTiles(tiles, biomes, 189, 158, 20, 16, TILE_FLOOR, 'sanctuary');
  fillEllipseTiles(tiles, biomes, 199, 166, 9.6, 7.6, TILE_FLOOR, 'sanctuary');
  fillRectTiles(tiles, biomes, 197, 160, 4, 13, TILE_PATH, 'sanctuary');
  fillEllipseTiles(tiles, biomes, 199, 162.5, 3.6, 3.0, TILE_RUNE, 'sanctuary');

  // Border walls inheriting local biome
  addWallBorder(tiles, biomes);

  // =========================================================================
  // POPULATE PROPS, HUB MONUMENTS, LORE STONES, DECOR & FOREGROUND DEPTH
  // =========================================================================

  // Your Tomb — Opened Ancient Sarcophagus at the heart of the burial chamber
  pushProp({
    kind: 'sarcophagus',
    x: SANCTUARY_CENTER.x,
    y: SANCTUARY_CENTER.y,
    radius: 19,
    height: 30,
    solid: true,
    blocksArrow: true,
    biome: 'sanctuary',
    variant: 0,
    loreId: 'sanctuary_altar',
    loreTitle: 'The Opened Sarcophagus',
    loreText: 'Its seal was broken from within. Dust still drifts where you slept through the silent ages.',
  });

  // Protagonist origin clues inside Your Tomb (subtle, no ending spoilers)
  pushProp({
    kind: 'origin_monument',
    x: 112 * TILE_SIZE + 8,
    y: 101 * TILE_SIZE + 8,
    radius: 9,
    height: 38,
    solid: true,
    blocksArrow: true,
    biome: 'sanctuary',
    variant: 0,
    loreId: 'tomb_statue',
    loreTitle: 'Weathered Effigy',
    loreText: 'A hooded archer carved in ancient slate. Its cloak and stance mirror your own shadow.',
  });

  pushProp({
    kind: 'wall_relief',
    x: 114 * TILE_SIZE + 8,
    y: 94 * TILE_SIZE + 8,
    radius: 7,
    height: 26,
    solid: true,
    blocksArrow: true,
    biome: 'sanctuary',
    variant: 0,
    loreId: 'tomb_wall',
    loreTitle: 'Carvings of the Eclipse',
    loreText: 'Worn reliefs encircle the chamber: twelve kneeling forms raising their hands toward a dark sun.',
  });

  pushProp({
    kind: 'lore_stone',
    x: 128 * TILE_SIZE + 8,
    y: 101 * TILE_SIZE + 8,
    radius: 8,
    height: 22,
    solid: true,
    blocksArrow: true,
    biome: 'sanctuary',
    variant: 1,
    loreId: 'tomb_ceremony',
    loreTitle: 'Shattered Rite Slab',
    loreText: 'Half-erased ceremonial vows remain: "Let the sleeper rest until the eclipse forgets its name."',
  });

  // Two diegetic practice resonance bells in Your Tomb (ring on arrow hit & recall)
  const hubBells: Array<[number, number, number]> = [
    [116, 107, 0],
    [124, 107, 1],
  ];
  for (const [tx, ty, variant] of hubBells) {
    pushProp({
      kind: 'resonance_bell',
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 7,
      height: 26,
      solid: true,
      blocksArrow: false,
      biome: 'sanctuary',
      variant,
    });
  }

  // Memory Journal lectern (Lore Archive + Quick Boss Rematch) inside Your Tomb
  pushProp({
    kind: 'memory_journal',
    x: 117 * TILE_SIZE + 8,
    y: 111 * TILE_SIZE + 8,
    radius: 8,
    height: 22,
    solid: true,
    blocksArrow: false,
    biome: 'sanctuary',
    variant: 0,
  });

  // Awakened Boss Rush Altar (appears & activates inside Your Tomb once the game has been completed)
  pushProp({
    kind: 'boss_rush_altar',
    x: 123 * TILE_SIZE + 8,
    y: 111 * TILE_SIZE + 8,
    radius: 8,
    height: 28,
    solid: false,
    blocksArrow: false,
    biome: 'sanctuary',
    variant: 0,
  });

  // 4 Elemental Hub Monuments (track 0..3 defeated guardians per element)
  const hubMonuments: Array<[number, number, Prop['element']]> = [
    [114, 99, 'earth'],
    [112, 108, 'nature'],
    [128, 108, 'water'],
    [126, 99, 'fire'],
  ];
  for (const [tx, ty, element] of hubMonuments) {
    pushProp({
      kind: 'element_monument',
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 10,
      height: 40,
      solid: true,
      blocksArrow: true,
      biome: 'sanctuary',
      variant: 0,
      element,
    });
  }

  // Hub braziers marking cardinal exits
  const hubBraziers: Array<[number, number, BiomeId]> = [
    [116, 95, 'temple'],
    [124, 95, 'temple'],
    [116, 115, 'ashen'],
    [124, 115, 'ashen'],
    [107, 101, 'forest'],
    [107, 109, 'forest'],
    [133, 101, 'cavern'],
    [133, 109, 'cavern'],
  ];
  for (const [tx, ty, biome] of hubBraziers) {
    pushProp({
      kind: 'brazier',
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 6,
      height: 18,
      solid: true,
      blocksArrow: false,
      biome,
      variant: Math.floor(hash2D(tx, ty) * 3),
    });
  }

  // Hub pillars, statues, banners & foreground threshold arches
  const hubPillars: Array<[number, number, 'pillar' | 'pillar_broken' | 'statue']> = [
    [110, 97, 'pillar'],
    [130, 97, 'pillar_broken'],
    [110, 113, 'pillar_broken'],
    [130, 113, 'pillar'],
    [116, 116, 'pillar'],
    [123, 116, 'pillar'],
    [116, 93, 'pillar'],
    [123, 93, 'pillar'],
  ];
  for (const [tx, ty, kind] of hubPillars) {
    pushProp({
      kind,
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 8,
      height: 30,
      solid: true,
      blocksArrow: true,
      biome: 'sanctuary',
      variant: Math.floor(hash2D(tx, ty) * 2),
    });
  }

  const hubDecor: Array<[number, number, Prop['kind'], number]> = [
    [115, 102, 'banner', 0],
    [125, 102, 'banner', 0],
    [115, 110, 'banner', 1],
    [125, 110, 'banner', 1],
    [111, 100, 'urn', 0],
    [112, 111, 'urn', 1],
    [128, 111, 'urn', 0],
    [130, 100, 'rubble', 0],
    [109, 106, 'rubble', 1],
    [131, 106, 'rubble', 0],
    [112, 104, 'sword_stuck', 0],
    [128, 104, 'sword_stuck', 1],
    [120, 94, 'foreground_arch', 0],
    [120, 116, 'foreground_arch', 0],
  ];
  for (const [tx, ty, kind, variant] of hubDecor) {
    pushProp({
      kind,
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 0,
      height: kind === 'foreground_arch' ? 60 : kind === 'banner' ? 28 : 10,
      solid: false,
      blocksArrow: false,
      biome: 'sanctuary',
      variant,
    });
  }

  // --- EARTH PATH PROPS ---
  for (let ty = 78; ty <= 92; ty += 4) {
    pushProp({ kind: 'lantern', x: 117 * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 5, height: 16, solid: true, blocksArrow: false, biome: 'temple', variant: 0 });
    pushProp({ kind: 'lantern', x: 122 * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 5, height: 16, solid: true, blocksArrow: false, biome: 'temple', variant: 1 });
  }
  pushProp({ kind: 'lore_stone', x: 129 * TILE_SIZE + 8, y: 82 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'temple', variant: 0, loreId: 'temple_inscription', loreTitle: 'Inscription of Stone', loreText: 'When the titan hammers earth, its hollow heart opens to sky.' });
  pushProp({ kind: 'lore_stone', x: 110 * TILE_SIZE + 8, y: 83 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'temple', variant: 2, loreId: 'temple_secret', loreTitle: 'Cracked Eclipse Seal', loreText: 'The builders wrote that they sealed darkness away. Yet every line in this vault faces inward.' });
  pushProp({ kind: 'lore_stone', x: 115 * TILE_SIZE + 8, y: 79 * TILE_SIZE + 8, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'temple', variant: 1, loreId: 'guardian_quote', loreTitle: 'Carved Threshold', loreText: 'He was told to never leave. The temple was already empty.', bossRef: 'guardian' });
  pushProp({ kind: 'lore_stone', x: 128 * TILE_SIZE + 8, y: 50.5 * TILE_SIZE + 4, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'temple', variant: 0, loreId: 'matriarch_quote', loreTitle: 'Stratum Tablet', loreText: 'She bore the weight of collapsing vaults so the ground above would never fall.', bossRef: 'matriarch' });
  pushProp({ kind: 'lore_stone', x: 112 * TILE_SIZE + 8, y: 23.5 * TILE_SIZE + 4, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'temple', variant: 2, loreId: 'worldroot_quote', loreTitle: 'Foundation Pillar', loreText: 'Its stone roots hold the continent together. Break them, and the silence spreads.', bossRef: 'worldroot' });

  // Earth Arena Pillars & Minerals
  for (const [tx, ty] of [[112, 60], [128, 60], [112, 69], [128, 69], [112, 33], [128, 33], [110, 8], [130, 8]]) {
    pushProp({ kind: 'pillar', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 10, height: 36, solid: true, blocksArrow: true, biome: 'temple', variant: Math.floor(hash2D(tx, ty) * 2) });
  }
  for (const [tx, ty] of [[107, 57], [132, 57], [107, 30], [132, 30], [106, 5], [133, 5], [120, 48], [120, 21]]) {
    pushProp({ kind: tx === 120 ? 'foreground_arch' : 'mineral_cluster', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: tx === 120 ? 60 : 20, solid: false, blocksArrow: false, biome: 'temple', variant: Math.floor(hash2D(tx, ty) * 3) });
  }

  // --- NATURE PATH PROPS ---
  for (let tx = 88; tx <= 102; tx += 4) {
    pushProp({ kind: 'tree', x: tx * TILE_SIZE + 8, y: 101 * TILE_SIZE + 4, radius: 9, height: 44, solid: true, blocksArrow: true, biome: 'forest', variant: Math.floor(hash2D(tx, 101) * 3) });
    pushProp({ kind: 'tree', x: tx * TILE_SIZE + 8, y: 108 * TILE_SIZE + 12, radius: 9, height: 44, solid: true, blocksArrow: true, biome: 'forest', variant: Math.floor(hash2D(tx, 108) * 3) });
  }
  pushProp({ kind: 'lore_stone', x: 94 * TILE_SIZE + 8, y: 95 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'forest', variant: 1, loreId: 'forest_whisper', loreTitle: 'Whisper of Antlers', loreText: 'Lure the charging crown into ancient bark to strike its sigil.' });
  pushProp({ kind: 'lore_stone', x: 94 * TILE_SIZE + 8, y: 113 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'forest', variant: 2, loreId: 'forest_secret', loreTitle: 'Rootbound Confession', loreText: 'The stag did not strike intruders in rage. It ran toward the sound of voices it once knew.' });
  pushProp({ kind: 'lore_stone', x: 89 * TILE_SIZE + 8, y: 99 * TILE_SIZE + 8, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'forest', variant: 1, loreId: 'stag_quote', loreTitle: 'Antlered Marker', loreText: 'The forest once followed his footsteps. Now, even the trees refuse to remember.', bossRef: 'stag' });
  pushProp({ kind: 'lore_stone', x: 56 * TILE_SIZE + 8, y: 98 * TILE_SIZE + 8, radius: 7, height: 22, solid: true, blocksArrow: true, biome: 'forest', variant: 0, loreId: 'choir_quote', loreTitle: 'Thorned Hymn', loreText: 'They sang in thorns to keep the rot from swallowing the canopy.', bossRef: 'choir' });
  pushProp({ kind: 'lore_stone', x: 27 * TILE_SIZE + 12, y: 111 * TILE_SIZE + 8, radius: 7, height: 22, solid: true, blocksArrow: true, biome: 'forest', variant: 2, loreId: 'saint_quote', loreTitle: 'Seed Relic', loreText: 'Inside his wooden ribs sleeps the last seed capable of waking spring.', bossRef: 'saint' });
  pushProp({ kind: 'watcher', x: 97 * TILE_SIZE + 8, y: 93 * TILE_SIZE + 8, radius: 0, height: 28, solid: false, blocksArrow: false, biome: 'forest', variant: 0 });

  // Nature Arena Trees, Roots & Canopy Overhangs (leaving east/west passages clear!)
  for (const [cx, cy, r] of [[72.5, 105, 12.0], [41.5, 105, 11.4], [13, 105, 10.6]]) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cosA = Math.cos(a);
      if (Math.abs(Math.sin(a)) < 0.35 && Math.abs(cosA) > 0.8) continue; // keep E/W passages wide open!
      pushProp({
        kind: i % 2 === 0 ? 'tree_ancient' : 'root_cluster',
        x: cx * TILE_SIZE + cosA * r * TILE_SIZE,
        y: cy * TILE_SIZE + Math.sin(a) * r * TILE_SIZE,
        radius: i % 2 === 0 ? 10 : 7,
        height: i % 2 === 0 ? 48 : 18,
        solid: true,
        blocksArrow: i % 2 === 0,
        biome: 'forest',
        variant: i % 3,
      });
    }
  }
  for (const [tx, ty] of [[90, 102], [56, 102], [27, 102], [72, 95], [41, 95], [13, 95]]) {
    pushProp({ kind: 'foreground_canopy', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: 64, solid: false, blocksArrow: false, biome: 'forest', variant: tx % 3 });
  }

  // --- WATER PATH PROPS ---
  for (let tx = 137; tx <= 152; tx += 4) {
    pushProp({ kind: 'crystal', x: tx * TILE_SIZE + 8, y: 102 * TILE_SIZE + 4, radius: 5, height: 20, solid: true, blocksArrow: false, biome: 'cavern', variant: 1 });
    pushProp({ kind: 'crystal', x: tx * TILE_SIZE + 8, y: 108 * TILE_SIZE + 10, radius: 5, height: 20, solid: true, blocksArrow: false, biome: 'cavern', variant: 2 });
  }
  pushProp({ kind: 'lore_stone', x: 146 * TILE_SIZE + 8, y: 113 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'cavern', variant: 2, loreId: 'cavern_oath', loreTitle: 'Oath of the Tide', loreText: 'Beneath black water waits a monarch. Wait until he rises to breathe.' });
  pushProp({ kind: 'lore_stone', x: 146 * TILE_SIZE + 8, y: 95 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'cavern', variant: 1, loreId: 'cavern_secret', loreTitle: 'Sunken Ledger', loreText: 'No king drowned the city alone. The eclipse mark appears on the floodgate keys.' });
  pushProp({ kind: 'lore_stone', x: 151 * TILE_SIZE + 8, y: 99 * TILE_SIZE + 8, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'cavern', variant: 2, loreId: 'king_quote', loreTitle: 'Flooded Tablet', loreText: 'He drowned an entire kingdom. But could not drown what followed him.', bossRef: 'king' });
  pushProp({ kind: 'lore_stone', x: 185 * TILE_SIZE + 4, y: 98 * TILE_SIZE + 8, radius: 7, height: 22, solid: true, blocksArrow: true, biome: 'cavern', variant: 1, loreId: 'leviathan_quote', loreTitle: 'Glass Prism', loreText: 'Its translucent ribs mirror the rivers that once fed the valley.', bossRef: 'leviathan' });
  pushProp({ kind: 'lore_stone', x: 213 * TILE_SIZE + 12, y: 111 * TILE_SIZE + 8, radius: 7, height: 22, solid: true, blocksArrow: true, biome: 'cavern', variant: 2, loreId: 'tide_quote', loreTitle: 'Abyssal Cairn', loreText: 'Should the tide fall silent, every spring above will turn to salt and dust.', bossRef: 'tide' });

  for (const [tx, ty] of [[168, 95], [168, 115], [199, 95], [199, 115], [227, 94], [227, 116]]) {
    pushProp({ kind: 'waterfall_basin', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: 24, solid: false, blocksArrow: false, biome: 'cavern', variant: tx % 2 });
  }
  for (const [tx, ty] of [[160, 97], [176, 97], [160, 113], [176, 113], [193, 97], [206, 113], [221, 97], [233, 113]]) {
    pushProp({ kind: 'crystal', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 7, height: 24, solid: true, blocksArrow: false, biome: 'cavern', variant: (tx + ty) % 3 });
  }

  // --- FIRE PATH PROPS ---
  for (let ty = 119; ty <= 131; ty += 4) {
    pushProp({ kind: 'brazier', x: 117 * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 6, height: 18, solid: true, blocksArrow: false, biome: 'ashen', variant: 2 });
    pushProp({ kind: 'brazier', x: 122 * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 6, height: 18, solid: true, blocksArrow: false, biome: 'ashen', variant: 2 });
  }
  pushProp({ kind: 'lore_stone', x: 110 * TILE_SIZE + 8, y: 124 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'ashen', variant: 3, loreId: 'ashen_epitaph', loreTitle: 'Epitaph of Cinder', loreText: 'Two arrows break the knight of ash. Fear the second dawn.' });
  pushProp({ kind: 'lore_stone', x: 130 * TILE_SIZE + 8, y: 124 * TILE_SIZE + 8, radius: 9, height: 22, solid: true, blocksArrow: true, biome: 'ashen', variant: 3, loreId: 'ashen_secret', loreTitle: 'Charred Prayer', loreText: 'Do not shatter all twelve seals unless you remember who forged the first arrow.' });
  pushProp({ kind: 'lore_stone', x: 115 * TILE_SIZE + 8, y: 129 * TILE_SIZE + 8, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'ashen', variant: 3, loreId: 'colossus_quote', loreTitle: 'Shattered Obelisk', loreText: 'The last knight never surrendered. He simply forgot what he was defending.', bossRef: 'colossus' });
  pushProp({ kind: 'lore_stone', x: 128 * TILE_SIZE + 8, y: 157.5 * TILE_SIZE + 4, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'ashen', variant: 3, loreId: 'oracle_quote', loreTitle: 'Ash Censer', loreText: 'She burned her own eyes to keep the prophecy of the eclipse from coming true.', bossRef: 'oracle' });
  pushProp({ kind: 'lore_stone', x: 112 * TILE_SIZE + 8, y: 182.5 * TILE_SIZE + 4, radius: 8, height: 22, solid: true, blocksArrow: true, biome: 'ashen', variant: 3, loreId: 'furnace_quote', loreTitle: 'Hearthstone', loreText: 'The last ember warms the winter crust. Extinguish it, and nothing wakes again.', bossRef: 'furnace' });

  for (const [tx, ty] of [[108, 138], [132, 138], [108, 150], [132, 150], [109, 165], [131, 165], [107, 191], [133, 191], [107, 203], [133, 203]]) {
    pushProp({ kind: 'furnace_vent', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: 14, solid: false, blocksArrow: false, biome: 'ashen', variant: tx % 2 });
  }
  for (const [tx, ty] of [[111, 141], [129, 141], [111, 169], [129, 169], [110, 196], [130, 196]]) {
    pushProp({ kind: 'pillar_broken', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 9, height: 28, solid: true, blocksArrow: true, biome: 'ashen', variant: 1 });
  }
  pushProp({ kind: 'foreground_arch', x: 120 * TILE_SIZE + 8, y: 158 * TILE_SIZE + 8, radius: 0, height: 60, solid: false, blocksArrow: false, biome: 'ashen', variant: 1 });
  pushProp({ kind: 'foreground_arch', x: 120 * TILE_SIZE + 8, y: 183 * TILE_SIZE + 8, radius: 0, height: 60, solid: false, blocksArrow: false, biome: 'ashen', variant: 1 });

  // --- THRONE SANCTUM PROPS ---
  pushProp({
    kind: 'ancient_throne',
    x: THRONE_POS.x,
    y: THRONE_POS.y,
    radius: 22,
    height: 52,
    solid: true,
    blocksArrow: true,
    biome: 'throne',
    variant: 0,
  });
  pushProp({
    kind: 'lore_stone',
    x: 156 * TILE_SIZE + 8,
    y: 74 * TILE_SIZE + 8,
    radius: 8,
    height: 22,
    solid: true,
    blocksArrow: true,
    biome: 'throne',
    variant: 0,
    loreId: 'throne_inscription',
    loreTitle: 'The Silent Crown',
    loreText: 'No enemy awaited you here. Only the seat you abandoned before the eclipse began.',
  });
  for (const [tx, ty] of [[155, 62], [171, 62], [155, 70], [171, 70], [158, 76], [168, 76]]) {
    pushProp({ kind: 'pillar_broken', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 9, height: 34, solid: true, blocksArrow: true, biome: 'throne', variant: tx % 2 });
  }
  // Golden braziers and crimson royal banners framing the vibrant Ancient Throne Room
  for (const [tx, ty] of [[158, 64], [168, 64], [158, 72], [168, 72], [160, 77], [166, 77]]) {
    pushProp({ kind: 'brazier', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 6, height: 20, solid: true, blocksArrow: false, biome: 'throne', variant: 0 });
  }
  for (const [tx, ty] of [[156, 65], [170, 65], [156, 73], [170, 73]]) {
    pushProp({ kind: 'banner', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: 30, solid: false, blocksArrow: false, biome: 'throne', variant: 0 });
  }
  pushProp({ kind: 'watcher', x: 132 * TILE_SIZE + 8, y: 95 * TILE_SIZE + 8, radius: 0, height: 28, solid: false, blocksArrow: false, biome: 'sanctuary', variant: 1 });

  // --- BOSS RUSH PREPARATION TEMPLE (TRIAL SHRINE) PROPS ---
  pushProp({
    kind: 'boss_rush_altar',
    x: BOSS_RUSH_TEMPLE_ALTAR.x,
    y: BOSS_RUSH_TEMPLE_ALTAR.y,
    radius: 10,
    height: 30,
    solid: true,
    blocksArrow: false,
    biome: 'sanctuary',
    variant: 1,
  });

  // Preparation guidance tablet near spawn (localized via sentinel title; never inflates 25/25 campaign lore)
  pushProp({
    kind: 'lore_stone',
    x: 33 * TILE_SIZE + 8,
    y: 169 * TILE_SIZE + 8,
    radius: 8,
    height: 22,
    solid: true,
    blocksArrow: true,
    biome: 'sanctuary',
    variant: 1,
    loreTitle: '__boss_rush_temple_plaque__',
    loreText: '__boss_rush_temple_plaque__',
  });

  // Runic Practice Target symmetrically opposite the plaque so players can test charge, aim, dodge, and recall before Boss Rush
  pushProp({
    kind: 'training_dummy',
    x: 41 * TILE_SIZE + 8,
    y: 169 * TILE_SIZE + 8,
    radius: 9,
    height: 26,
    solid: true,
    blocksArrow: false,
    biome: 'sanctuary',
    variant: 0,
  });

  // 2 practice resonance bells so players can warm up aiming, shooting, recalling & touch controls
  for (const [tx, ty, variant] of [
    [33, 165, 0],
    [41, 165, 1],
  ] as const) {
    pushProp({
      kind: 'resonance_bell',
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 7,
      height: 26,
      solid: true,
      blocksArrow: false,
      biome: 'sanctuary',
      variant,
    });
  }

  // 4 ceremonial lit braziers + banners framing the Trial Shrine
  for (const [tx, ty] of [
    [32, 162],
    [42, 162],
    [31, 171],
    [43, 171],
  ]) {
    pushProp({ kind: 'brazier', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 6, height: 18, solid: true, blocksArrow: false, biome: 'sanctuary', variant: 0 });
  }

  // Combat Tutorial Chamber — framing pillars, banners, and lit amber braziers
  for (const [tx, ty] of [
    [192, 161],
    [206, 161],
    [192, 171],
    [206, 171],
  ]) {
    pushProp({ kind: 'brazier', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 6, height: 18, solid: true, blocksArrow: false, biome: 'sanctuary', variant: 0 });
  }
  for (const [tx, ty] of [
    [191, 160],
    [207, 160],
    [191, 172],
    [207, 172],
  ]) {
    pushProp({ kind: 'pillar', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 7, height: 28, solid: true, blocksArrow: true, biome: 'sanctuary', variant: 0 });
  }
  for (const [tx, ty] of [
    [31, 161],
    [43, 161],
  ]) {
    pushProp({ kind: 'banner', x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, radius: 0, height: 30, solid: false, blocksArrow: false, biome: 'sanctuary', variant: 0 });
  }

  // 4 carved elemental pillars flanking the shrine
  for (const [tx, ty, element] of [
    [29, 163, 'earth'],
    [29, 169, 'nature'],
    [44, 163, 'water'],
    [44, 169, 'fire'],
  ] as Array<[number, number, Prop['element']]>) {
    pushProp({
      kind: 'element_monument',
      x: tx * TILE_SIZE + 8,
      y: ty * TILE_SIZE + 8,
      radius: 10,
      height: 36,
      solid: true,
      blocksArrow: true,
      biome: 'sanctuary',
      variant: 0,
      element,
    });
  }

  return {
    tiles,
    biomes,
    props,
    arenas: ARENAS,
    passages: PASSAGES,
    sealedBossId: null,
    sealedGateProgress: 0,
    unlockedPassages: [],
  };
}

export function getTileAt(world: WorldData, tx: number, ty: number): number {
  if (tx < 0 || tx >= WORLD_COLS || ty < 0 || ty >= WORLD_ROWS) return TILE_VOID;
  return world.tiles[idx(tx, ty)];
}

export function getBiomeAtWorld(world: WorldData, wx: number, wy: number): BiomeId {
  const tx = Math.floor(wx / TILE_SIZE);
  const ty = Math.floor(wy / TILE_SIZE);
  if (tx < 0 || tx >= WORLD_COLS || ty < 0 || ty >= WORLD_ROWS) return 'sanctuary';
  return world.biomes[idx(tx, ty)];
}

export function isTileWalkable(world: WorldData, tx: number, ty: number): boolean {
  const t = getTileAt(world, tx, ty);
  return t !== TILE_VOID && t !== TILE_WALL && t !== TILE_WATER;
}

export function isTileArrowPassable(world: WorldData, tx: number, ty: number): boolean {
  const t = getTileAt(world, tx, ty);
  return t !== TILE_VOID && t !== TILE_WALL;
}

export function isPassageBlocked(world: WorldData, passageId: PassageId): boolean {
  return !world.unlockedPassages.includes(passageId);
}

/**
 * Single source of truth for ALL solid barrier rects sealing an active boss arena.
 * Includes both the arena's main entrance gate AND any connected exit passage
 * (even if previously unlocked), guaranteeing identical collision and visual geometry.
 */
export function getArenaSealRects(world: WorldData, bossId: BossId): Rect[] {
  const arena = world.arenas[bossId];
  const rects: Rect[] = [arena.gateRect];
  const passages = Object.values(world.passages);
  for (let i = 0; i < passages.length; i++) {
    const p = passages[i];
    if (p.id !== 'throne_gate' && p.requiredBosses.includes(bossId)) {
      rects.push(p.rect);
    }
  }
  return rects;
}

export function isWorldPointBlocked(
  world: WorldData,
  wx: number,
  wy: number,
  radius: number,
  forArrow = false
): boolean {
  // Check ALL sealed active boss arena barriers (entrance + exit)
  if (world.sealedBossId) {
    const sealRects = getArenaSealRects(world, world.sealedBossId);
    for (let i = 0; i < sealRects.length; i++) {
      const gate = sealRects[i];
      if (forArrow) {
        if (pointInRect(wx, wy, gate)) return true;
      } else if (
        wx + radius > gate.x &&
        wx - radius < gate.x + gate.w &&
        wy + radius > gate.y &&
        wy - radius < gate.y + gate.h
      ) {
        return true;
      }
    }
  }

  // Check sealed progression passages (Tier 1->2, Tier 2->3, and Throne Gate)
  const passageList = Object.values(world.passages);
  for (let i = 0; i < passageList.length; i++) {
    const p = passageList[i];
    if (!isPassageBlocked(world, p.id)) continue;
    const r = p.rect;
    if (forArrow) {
      if (pointInRect(wx, wy, r)) return true;
    } else if (
      wx + radius > r.x &&
      wx - radius < r.x + r.w &&
      wy + radius > r.y &&
      wy - radius < r.y + r.h
    ) {
      return true;
    }
  }

  const minTx = Math.floor((wx - radius) / TILE_SIZE);
  const maxTx = Math.floor((wx + radius) / TILE_SIZE);
  const minTy = Math.floor((wy - radius) / TILE_SIZE);
  const maxTy = Math.floor((wy + radius) / TILE_SIZE);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const passable = forArrow ? isTileArrowPassable(world, tx, ty) : isTileWalkable(world, tx, ty);
      if (!passable) {
        const rx = tx * TILE_SIZE;
        const ry = ty * TILE_SIZE;
        const closestX = Math.max(rx, Math.min(wx, rx + TILE_SIZE));
        const closestY = Math.max(ry, Math.min(wy, ry + TILE_SIZE));
        const dx = wx - closestX;
        const dy = wy - closestY;
        if (dx * dx + dy * dy < radius * radius) {
          return true;
        }
      }
    }
  }

  for (let i = 0; i < world.props.length; i++) {
    const p = world.props[i];
    if (p.destroyed) continue;
    if (forArrow ? !p.blocksArrow : !p.solid) continue;
    const dx = wx - p.x;
    const dy = wy - p.y;
    const r = radius + p.radius;
    if (dx * dx + dy * dy < r * r) {
      return true;
    }
  }

  return false;
}

export function resolveCircleWorldCollision(
  world: WorldData,
  wx: number,
  wy: number,
  radius: number
): Vec2 {
  let x = wx;
  let y = wy;

  const pushOutRect = (rect: Rect) => {
    const closestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    const dx = x - closestX;
    const dy = y - closestY;
    const dSq = dx * dx + dy * dy;
    if (dSq === 0) {
      // Center penetrated inside rect: push out cleanly across the nearest face
      const distLeft = x - rect.x;
      const distRight = rect.x + rect.w - x;
      const distTop = y - rect.y;
      const distBottom = rect.y + rect.h - y;
      const minDist = Math.min(distLeft, distRight, distTop, distBottom);
      if (minDist === distLeft) {
        x = rect.x - radius;
      } else if (minDist === distRight) {
        x = rect.x + rect.w + radius;
      } else if (minDist === distTop) {
        y = rect.y - radius;
      } else {
        y = rect.y + rect.h + radius;
      }
      return;
    }
    if (dSq < radius * radius) {
      const d = Math.sqrt(dSq);
      const push = radius - d;
      x += (dx / d) * push;
      y += (dy / d) * push;
    }
  };

  const passageList = Object.values(world.passages);
  const sealRects = world.sealedBossId ? getArenaSealRects(world, world.sealedBossId) : null;

  for (let pass = 0; pass < 3; pass++) {
    const minTx = Math.floor((x - radius - 2) / TILE_SIZE);
    const maxTx = Math.floor((x + radius + 2) / TILE_SIZE);
    const minTy = Math.floor((y - radius - 2) / TILE_SIZE);
    const maxTy = Math.floor((y + radius + 2) / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (isTileWalkable(world, tx, ty)) continue;
        pushOutRect({
          x: tx * TILE_SIZE,
          y: ty * TILE_SIZE,
          w: TILE_SIZE,
          h: TILE_SIZE,
        });
      }
    }

    if (sealRects) {
      for (let i = 0; i < sealRects.length; i++) {
        pushOutRect(sealRects[i]);
      }
    }

    for (let i = 0; i < passageList.length; i++) {
      if (isPassageBlocked(world, passageList[i].id)) {
        pushOutRect(passageList[i].rect);
      }
    }

    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (!p.solid || p.destroyed) continue;
      const dx = x - p.x;
      const dy = y - p.y;
      const r = radius + p.radius;
      const dSq = dx * dx + dy * dy;
      if (dSq < r * r) {
        const d = Math.max(Math.sqrt(dSq), 0.001);
        const push = r - d;
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
    }
  }

  return { x, y };
}
