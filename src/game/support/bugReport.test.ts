import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUG_REPORT_MAX_LENGTH,
  buildBugReportMailto,
  CREATOR_BUG_REPORT_EMAIL,
  formatBugReportPlainText,
  SlidingWindowRateLimiter,
  validateBugReportPayload,
} from './bugReport';

test('validateBugReportPayload accepts valid anonymous report and sanitizes header-injection chars', () => {
  const res = validateBugReportPayload({
    category: 'controls',
    description: '  Ao apertar Espaço no chefe de fogo\r\na esquiva travou.  ',
    location: 'Arena do Vulcão\r\nBcc: evil@example.com',
    deviceInfo: 'Desktop 1920x1080\nKeyboard',
    locale: 'pt-BR',
    website: '',
  });
  assert.equal(res.ok, true);
  if (res.ok && !res.honeypotTriggered) {
    assert.equal(res.data.category, 'controls');
    assert.equal(res.data.description, 'Ao apertar Espaço no chefe de fogo\na esquiva travou.');
    assert.equal(res.data.location.includes('\r'), false);
    assert.equal(res.data.location.includes('\n'), false);
    assert.equal(res.data.deviceInfo.includes('\n'), false);
    assert.equal(res.data.locale, 'pt-BR');
  }
});

test('validateBugReportPayload rejects invalid categories, short descriptions, and oversized payloads', () => {
  assert.deepEqual(
    validateBugReportPayload({ category: 'hack', description: 'Valid long description here' }),
    { ok: false, reason: 'invalid_category' }
  );
  assert.deepEqual(
    validateBugReportPayload({ category: 'gameplay', description: 'curto' }),
    { ok: false, reason: 'description_too_short' }
  );
  assert.deepEqual(
    validateBugReportPayload({ category: 'gameplay', description: 'x'.repeat(BUG_REPORT_MAX_LENGTH + 1) }),
    { ok: false, reason: 'description_too_long' }
  );
});

test('validateBugReportPayload flags honeypot submissions cleanly', () => {
  const res = validateBugReportPayload({
    category: 'other',
    description: 'Buy cheap coins now!',
    website: 'https://spam.example',
  });
  assert.deepEqual(res, { ok: true, honeypotTriggered: true });
});

test('buildBugReportMailto targets creator email with encoded subject and body', () => {
  const data = {
    category: 'visual' as const,
    description: 'Sprite piscou na entrada da tumba.',
    location: 'Tumba',
    deviceInfo: 'Mobile 390x844',
    locale: 'pt-BR' as const,
  };
  const href = buildBugReportMailto(data);
  assert.ok(href.startsWith(`mailto:${CREATOR_BUG_REPORT_EMAIL}?subject=`));
  assert.ok(href.includes(encodeURIComponent('[ECLIPSE Bug] VISUAL')));
  assert.ok(formatBugReportPlainText(data).includes('Sprite piscou na entrada da tumba.'));
});

test('SlidingWindowRateLimiter enforces per-key request limits and expires old hits', () => {
  const limiter = new SlidingWindowRateLimiter(2, 60_000, 10);
  assert.equal(limiter.check('ip-1', 1000).allowed, true);
  assert.equal(limiter.check('ip-1', 2000).allowed, true);
  const blocked = limiter.check('ip-1', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 58);

  // Different key still allowed
  assert.equal(limiter.check('ip-2', 3000).allowed, true);

  // Window expires cleanly
  assert.equal(limiter.check('ip-1', 62_000).allowed, true);
});
