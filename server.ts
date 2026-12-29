import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CREATOR_BUG_REPORT_EMAIL,
  formatBugReportPlainText,
  SlidingWindowRateLimiter,
  validateBugReportPayload,
} from './src/game/support/bugReport.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Lightweight no-WebSocket /@vite/client stub used when running Express + Vite
 * middlewareMode with HMR disabled (e.g. Cloud Run / AI Studio preview where
 * Vite's standalone HMR WebSocket port is unavailable). Preserves CSS injection
 * and HMR API exports so dev modules run cleanly with zero WebSocket errors.
 */
const NOOP_VITE_CLIENT_MODULE = `
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function injectQuery(url) {
  return url;
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export class ErrorOverlay extends HTMLElement {}
`;

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));
  const port = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const bugReportLimiter = new SlidingWindowRateLimiter(4, 10 * 60 * 1000, 500);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/report-bug', async (req, res) => {
    const validation = validateBugReportPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ ok: false, error: validation.reason });
      return;
    }

    // Silent success for bot honeypot triggers without sending any email
    if (validation.honeypotTriggered) {
      res.status(200).json({ ok: true, delivered: true });
      return;
    }

    const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = bugReportLimiter.check(clientKey);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ ok: false, error: 'rate_limited', retryAfterSec: limit.retryAfterSec });
      return;
    }

    const report = validation.data;
    const subject = `[ECLIPSE Bug] ${report.category.toUpperCase()}${report.location ? ` - ${report.location.slice(0, 48)}` : ''}`;
    const plainBody = formatBugReportPlainText(report);

    try {
      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (resendKey) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9000);
        try {
          const upstream = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'ECLIPSE Bug Reporter <onboarding@resend.dev>',
              to: [CREATOR_BUG_REPORT_EMAIL],
              subject,
              text: plainBody,
            }),
            signal: controller.signal,
          });
          if (upstream.ok) {
            res.status(200).json({ ok: true, delivered: true });
            return;
          }
        } finally {
          clearTimeout(timeout);
        }
      }

      // Primary keyless anonymous email relay to hardcoded creator inbox via FormSubmit AJAX
      const appOrigin =
        process.env.APP_URL?.trim() ||
        (typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
          ? req.headers.origin
          : 'https://eclipse-the-last-arrow.app');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const upstream = await fetch(`https://formsubmit.co/ajax/${CREATOR_BUG_REPORT_EMAIL}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Origin: appOrigin,
            Referer: `${appOrigin.replace(/\/$/, '')}/`,
            'User-Agent': 'ECLIPSE-Bug-Reporter/1.0',
          },
          body: JSON.stringify({
            _subject: subject,
            _captcha: 'false',
            _template: 'table',
            Game: 'ECLIPSE — THE LAST ARROW',
            Category: report.category,
            Locale: report.locale,
            Location: report.location || 'Not specified',
            Device: report.deviceInfo || 'Not specified',
            Description: report.description,
          }),
          signal: controller.signal,
        });

        if (upstream.ok) {
          const payload = (await upstream.json().catch(() => null)) as { success?: string | boolean } | null;
          if (!payload || payload.success === true || payload.success === 'true') {
            res.status(200).json({ ok: true, delivered: true });
            return;
          }
        }
      } finally {
        clearTimeout(timeout);
      }

      res.status(502).json({ ok: false, error: 'delivery_unavailable' });
    } catch {
      res.status(502).json({ ok: false, error: 'delivery_unavailable' });
    }
  });

  if (!isProd) {
    // Serve no-WS Vite client stub before Vite middleware so @vite/client never opens a failing WS
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(NOOP_VITE_CLIENT_MODULE);
    });

    // Self-cleaning dev SW stub in case an older preview session registered /dev-sw.js
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/javascript; charset=utf-8').send(`
        self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', (event) => {
          event.waitUntil((async () => {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
            await self.registration.unregister();
          })());
        });
      `);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[ECLIPSE] Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
