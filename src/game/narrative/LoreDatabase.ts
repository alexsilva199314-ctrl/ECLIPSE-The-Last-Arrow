import type { BiomeId, BossId } from '../types';

export type LoreEntryId =
  | 'sanctuary_altar'
  | 'tomb_statue'
  | 'tomb_wall'
  | 'tomb_ceremony'
  | 'temple_inscription'
  | 'forest_whisper'
  | 'cavern_oath'
  | 'ashen_epitaph'
  | 'guardian_quote'
  | 'matriarch_quote'
  | 'worldroot_quote'
  | 'stag_quote'
  | 'choir_quote'
  | 'saint_quote'
  | 'king_quote'
  | 'leviathan_quote'
  | 'tide_quote'
  | 'colossus_quote'
  | 'oracle_quote'
  | 'furnace_quote'
  | 'temple_secret'
  | 'forest_secret'
  | 'cavern_secret'
  | 'ashen_secret'
  | 'throne_inscription';

export interface LoreEntryMeta {
  id: LoreEntryId;
  biome: BiomeId;
  category: 'altar' | 'hint' | 'boss_quote' | 'secret';
  relatedBoss?: BossId;
  contradicts?: LoreEntryId;
  sharedSymbol: boolean;
}

/**
 * Fragmented environmental lore catalog for Your Tomb, all 12 guardians, elemental ruins, and the Ancient Throne.
 * Localized prose lives in src/i18n/* so switching languages updates every inscription immediately.
 */
export const LORE_DATABASE: Record<LoreEntryId, LoreEntryMeta> = {
  sanctuary_altar: { id: 'sanctuary_altar', biome: 'sanctuary', category: 'altar', sharedSymbol: true },
  tomb_statue: { id: 'tomb_statue', biome: 'sanctuary', category: 'secret', sharedSymbol: true },
  tomb_wall: { id: 'tomb_wall', biome: 'sanctuary', category: 'secret', sharedSymbol: true },
  tomb_ceremony: { id: 'tomb_ceremony', biome: 'sanctuary', category: 'secret', contradicts: 'sanctuary_altar', sharedSymbol: true },
  temple_inscription: { id: 'temple_inscription', biome: 'temple', category: 'hint', relatedBoss: 'guardian', sharedSymbol: false },
  forest_whisper: { id: 'forest_whisper', biome: 'forest', category: 'hint', relatedBoss: 'stag', sharedSymbol: false },
  cavern_oath: { id: 'cavern_oath', biome: 'cavern', category: 'hint', relatedBoss: 'king', sharedSymbol: false },
  ashen_epitaph: { id: 'ashen_epitaph', biome: 'ashen', category: 'hint', relatedBoss: 'colossus', sharedSymbol: false },
  guardian_quote: { id: 'guardian_quote', biome: 'temple', category: 'boss_quote', relatedBoss: 'guardian', sharedSymbol: true },
  matriarch_quote: { id: 'matriarch_quote', biome: 'temple', category: 'boss_quote', relatedBoss: 'matriarch', sharedSymbol: true },
  worldroot_quote: { id: 'worldroot_quote', biome: 'temple', category: 'boss_quote', relatedBoss: 'worldroot', sharedSymbol: true },
  stag_quote: { id: 'stag_quote', biome: 'forest', category: 'boss_quote', relatedBoss: 'stag', sharedSymbol: true },
  choir_quote: { id: 'choir_quote', biome: 'forest', category: 'boss_quote', relatedBoss: 'choir', sharedSymbol: true },
  saint_quote: { id: 'saint_quote', biome: 'forest', category: 'boss_quote', relatedBoss: 'saint', sharedSymbol: true },
  king_quote: { id: 'king_quote', biome: 'cavern', category: 'boss_quote', relatedBoss: 'king', sharedSymbol: true },
  leviathan_quote: { id: 'leviathan_quote', biome: 'cavern', category: 'boss_quote', relatedBoss: 'leviathan', sharedSymbol: true },
  tide_quote: { id: 'tide_quote', biome: 'cavern', category: 'boss_quote', relatedBoss: 'tide', sharedSymbol: true },
  colossus_quote: { id: 'colossus_quote', biome: 'ashen', category: 'boss_quote', relatedBoss: 'colossus', sharedSymbol: true },
  oracle_quote: { id: 'oracle_quote', biome: 'ashen', category: 'boss_quote', relatedBoss: 'oracle', sharedSymbol: true },
  furnace_quote: { id: 'furnace_quote', biome: 'ashen', category: 'boss_quote', relatedBoss: 'furnace', sharedSymbol: true },
  temple_secret: { id: 'temple_secret', biome: 'temple', category: 'secret', relatedBoss: 'guardian', contradicts: 'sanctuary_altar', sharedSymbol: true },
  forest_secret: { id: 'forest_secret', biome: 'forest', category: 'secret', relatedBoss: 'stag', contradicts: 'forest_whisper', sharedSymbol: true },
  cavern_secret: { id: 'cavern_secret', biome: 'cavern', category: 'secret', relatedBoss: 'king', contradicts: 'temple_secret', sharedSymbol: true },
  ashen_secret: { id: 'ashen_secret', biome: 'ashen', category: 'secret', relatedBoss: 'colossus', contradicts: 'sanctuary_altar', sharedSymbol: true },
  throne_inscription: { id: 'throne_inscription', biome: 'throne', category: 'secret', contradicts: 'sanctuary_altar', sharedSymbol: true },
};

export const ALL_LORE_IDS: LoreEntryId[] = Object.keys(LORE_DATABASE) as LoreEntryId[];

export function isLoreEntryId(value: string | undefined): value is LoreEntryId {
  return Boolean(value && value in LORE_DATABASE);
}
