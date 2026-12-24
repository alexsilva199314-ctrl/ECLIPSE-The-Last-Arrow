import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialGameState, killPlayer } from '../simulation';
import { formatRankingTime, getDefaultCountryForLocale } from './countries';
import {
  COUNTRY_CODE_PATTERN,
  PLAYER_NAME_MAX_LENGTH,
  PLAYER_NAME_MIN_LENGTH,
  sanitizeRankingInput,
} from './RankingService';

test('sanitizeRankingInput validates player name, country code, and numeric bounds against blueprint', () => {
  const valid = sanitizeRankingInput({
    playerName: '  Arqueiro   do Eclipse  ',
    countryCode: 'br',
    completionTimeSeconds: 512.7,
    deaths: 4,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.playerName, 'Arqueiro do Eclipse');
    assert.equal(valid.data.countryCode, 'BR');
    assert.ok(COUNTRY_CODE_PATTERN.test(valid.data.countryCode));
    assert.equal(valid.data.completionTimeSeconds, 513);
    assert.equal(valid.data.deaths, 4);
  }

  // Name too short rejected
  assert.deepEqual(
    sanitizeRankingInput({
      playerName: 'A',
      countryCode: 'BR',
      completionTimeSeconds: 100,
      deaths: 0,
    }),
    { ok: false, reason: 'invalid_name' }
  );

  // Overlong name truncated cleanly to blueprint maxLength
  const longName = sanitizeRankingInput({
    playerName: 'X'.repeat(60),
    countryCode: 'US',
    completionTimeSeconds: 0,
    deaths: -3,
  });
  assert.equal(longName.ok, true);
  if (longName.ok) {
    assert.equal(longName.data.playerName.length, PLAYER_NAME_MAX_LENGTH);
    assert.ok(longName.data.playerName.length >= PLAYER_NAME_MIN_LENGTH);
    assert.equal(longName.data.completionTimeSeconds, 1);
    assert.equal(longName.data.deaths, 0);
  }

  // Invalid country code rejected
  assert.deepEqual(
    sanitizeRankingInput({
      playerName: 'Arqueiro',
      countryCode: 'BRA',
      completionTimeSeconds: 120,
      deaths: 1,
    }),
    { ok: false, reason: 'invalid_country' }
  );
});

test('formatRankingTime and getDefaultCountryForLocale work across short and long runs', () => {
  assert.equal(formatRankingTime(65), '01:05');
  assert.equal(formatRankingTime(3661), '01:01:01');
  assert.equal(getDefaultCountryForLocale('pt-BR'), 'BR');
  assert.equal(getDefaultCountryForLocale('en'), 'US');
  assert.equal(getDefaultCountryForLocale('zh-CN'), 'CN');
});

test('temporary immortalMode prevents death in killPlayer and restores lethality when disabled', () => {
  const state = createInitialGameState(null, true);
  state.immortalMode = true;

  killPlayer(state, 'guardian');
  assert.equal(state.player.alive, true, 'Player must survive lethal hit while immortalMode is enabled');
  assert.equal(state.deaths, 0, 'Deaths must not increment while immortalMode is enabled');
  assert.ok(state.player.invulnTimer > 0, 'Brief ward invulnerability should trigger');

  state.immortalMode = false;
  state.player.invulnTimer = 0;
  killPlayer(state, 'guardian');
  assert.equal(state.player.alive, false, 'Player must die normally once immortalMode is disabled');
  assert.equal(state.deaths, 1);
});
