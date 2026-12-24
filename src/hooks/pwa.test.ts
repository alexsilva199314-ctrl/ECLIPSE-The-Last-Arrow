import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectStandaloneMode,
  resolveInstallGuidePlatform,
} from './usePWAInstall';

test('resolveInstallGuidePlatform classifies iframe, iOS, and desktop environments accurately', () => {
  assert.equal(
    resolveInstallGuidePlatform({
      inIframe: true,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
    }),
    'iframe'
  );
  assert.equal(
    resolveInstallGuidePlatform({
      inIframe: false,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
    }),
    'desktop'
  );
  assert.equal(
    resolveInstallGuidePlatform({
      inIframe: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
    }),
    'ios'
  );
  assert.equal(detectStandaloneMode(), false);
});
