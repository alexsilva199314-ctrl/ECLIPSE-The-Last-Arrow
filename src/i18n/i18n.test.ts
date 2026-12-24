import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_BOSS_IDS } from '../game/progression/ElementalProgressionManager';
import { ALL_LORE_IDS } from '../game/narrative/LoreDatabase';
import { en } from './en';
import { ptBR } from './pt-BR';
import { zhCN } from './zh-CN';

function flattenKeys(obj: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') {
        out[key] = v;
      } else {
        Object.assign(out, flattenKeys(v, key));
      }
    }
  }
  return out;
}

test('all locales share identical translation keys and non-empty strings', () => {
  const ptFlat = flattenKeys(ptBR);
  const enFlat = flattenKeys(en);
  const zhFlat = flattenKeys(zhCN);

  const ptKeys = Object.keys(ptFlat).sort();
  const enKeys = Object.keys(enFlat).sort();
  const zhKeys = Object.keys(zhFlat).sort();

  assert.deepEqual(enKeys, ptKeys, 'English keys must match pt-BR keys');
  assert.deepEqual(zhKeys, ptKeys, 'Simplified Chinese keys must match pt-BR keys');

  for (const [name, flat] of [
    ['pt-BR', ptFlat],
    ['en', enFlat],
    ['zh-CN', zhFlat],
  ] as const) {
    for (const [k, v] of Object.entries(flat)) {
      assert.ok(v.trim().length > 0, `Translation ${name}:${k} must not be empty`);
    }
  }
});

test('all 6 biomes, 12 bosses, 22 lore inscriptions, 6 intro lines, 12 memorials, and True Ending are translated', () => {
  const sortedBosses = [...ALL_BOSS_IDS].sort();
  const sortedLore = [...ALL_LORE_IDS].sort();

  for (const bundle of [ptBR, en, zhCN]) {
    assert.deepEqual(Object.keys(bundle.biomes).sort(), [
      'ashen',
      'cavern',
      'forest',
      'sanctuary',
      'temple',
      'throne',
    ]);
    assert.deepEqual(Object.keys(bundle.bosses).sort(), sortedBosses);
    assert.deepEqual(Object.keys(bundle.lore).sort(), sortedLore);
    assert.equal(bundle.intro.lines.length, 6);
    assert.equal(bundle.ending.lines.length, 4);
    assert.ok(bundle.ending.finalPhrase.trim().length > 0);
    assert.ok(bundle.hud.interactSit.trim().length > 0);
    assert.deepEqual(Object.keys(bundle.memorial.entries).sort(), sortedBosses);
    for (const id of ALL_BOSS_IDS) {
      assert.ok(bundle.memorial.entries[id].paragraphs.length >= 3);
      assert.ok(bundle.memorial.entries[id].finalLine.trim().length > 0);
    }
  }
});
