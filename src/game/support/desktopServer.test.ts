import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  createDesktopServer,
  listenDesktopServer,
  resolveSafeStaticFile,
} = require('../../../electron/staticServer.cjs') as {
  createDesktopServer: (
    distDir: string,
    options?: { fetchImpl?: typeof fetch }
  ) => import('node:http').Server;
  listenDesktopServer: (server: import('node:http').Server, preferredPort?: number) => Promise<number>;
  resolveSafeStaticFile: (
    distDir: string,
    rawPathname: string
  ) => { forbidden: boolean; filePath: string | null };
};

test('Electron desktop static server serves built assets, blocks path traversal, and handles bug reports', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eclipse-exe-test-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'index.html'), '<!doctype html><html><body>ECLIPSE EXE</body></html>');
    fs.writeFileSync(path.join(tmpDir, 'assets', 'app.js'), 'console.log("ok");');

    // Direct traversal unit check
    assert.equal(resolveSafeStaticFile(tmpDir, '/../../package.json').forbidden, true);
    assert.equal(resolveSafeStaticFile(tmpDir, '/%2e%2e/package.json').forbidden, true);

    let forwardedPayload: Record<string, unknown> | null = null;
    const mockFetch: typeof fetch = async (_url, init) => {
      forwardedPayload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify({ success: 'true' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const server = createDesktopServer(tmpDir, { fetchImpl: mockFetch });
    const port = await listenDesktopServer(server, 0);
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const indexRes = await fetch(`${baseUrl}/`);
      assert.equal(indexRes.status, 200);
      assert.match(indexRes.headers.get('content-type') ?? '', /text\/html/);
      assert.equal(indexRes.headers.get('cache-control'), 'no-store');
      assert.match(await indexRes.text(), /ECLIPSE EXE/);

      const assetRes = await fetch(`${baseUrl}/assets/app.js`);
      assert.equal(assetRes.status, 200);
      assert.match(assetRes.headers.get('cache-control') ?? '', /immutable/);

      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      assert.deepEqual(await healthRes.json(), { ok: true, runtime: 'electron-desktop' });

      const traversalRes = await fetch(`${baseUrl}/..%2fpackage.json`);
      assert.equal(traversalRes.status, 403);

      // Short bug report rejected with 400
      const shortRes = await fetch(`${baseUrl}/api/report-bug`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'gameplay', description: 'curto' }),
      });
      assert.equal(shortRes.status, 400);

      // Honeypot accepted silently without calling upstream
      const botRes = await fetch(`${baseUrl}/api/report-bug`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: 'gameplay',
          description: 'Mensagem longa de bot para testar honeypot',
          website: 'https://spam.example',
        }),
      });
      assert.equal(botRes.status, 200);
      assert.equal(forwardedPayload, null);

      // Valid bug report forwards anonymously to FormSubmit
      const validRes = await fetch(`${baseUrl}/api/report-bug`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: 'controls',
          locale: 'pt-BR',
          location: 'Menu Principal',
          description: 'Testando envio anonimo de bug pelo executavel Windows.',
          deviceInfo: 'PC 1920x1080 | Keyboard/Mouse/Gamepad | pt-BR',
        }),
      });
      assert.equal(validRes.status, 200);
      assert.ok(forwardedPayload !== null);
      assert.equal((forwardedPayload as Record<string, unknown>).Category, 'controls');
    } finally {
      server.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
