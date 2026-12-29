const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const CREATOR_BUG_REPORT_EMAIL = 'alexsilva199314@gmail.com';
const VALID_CATEGORIES = new Set(['gameplay', 'controls', 'visual', 'audio', 'ranking', 'other']);
const VALID_LOCALES = new Set(['pt-BR', 'en', 'zh-CN']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function validateBugPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, reason: 'invalid_payload' };
  }
  const website = typeof raw.website === 'string' ? raw.website.trim() : '';
  if (website.length > 0) {
    return { ok: true, honeypotTriggered: true };
  }
  const category = VALID_CATEGORIES.has(raw.category) ? raw.category : 'other';
  const locale = VALID_LOCALES.has(raw.locale) ? raw.locale : 'pt-BR';
  const location = sanitizeText(raw.location, 120);
  const description = sanitizeText(raw.description, 2000);
  const deviceInfo = sanitizeText(raw.deviceInfo, 220);

  if (description.length < 10) {
    return { ok: false, reason: 'description_too_short' };
  }
  return {
    ok: true,
    honeypotTriggered: false,
    data: { category, locale, location, description, deviceInfo },
  };
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        resolve(null);
      }
    });
    req.on('error', reject);
  });
}

function resolveSafeStaticFile(distDir, rawPathname) {
  const root = path.resolve(distDir);
  let decoded = '/';
  try {
    decoded = decodeURIComponent(rawPathname || '/');
  } catch {
    return { forbidden: true, filePath: null };
  }

  // Reject explicit traversal segments or null bytes
  if (decoded.includes('\0') || decoded.split(/[\\/]+/).includes('..')) {
    return { forbidden: true, filePath: null };
  }

  const relativePath = decoded.replace(/^\/+/, '');
  const candidate = path.resolve(root, relativePath || 'index.html');
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    return { forbidden: true, filePath: null };
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return { forbidden: false, filePath: candidate };
  }

  // SPA fallback only for extensionless navigation routes
  if (!path.extname(relativePath)) {
    const indexPath = path.join(root, 'index.html');
    if (fs.existsSync(indexPath)) {
      return { forbidden: false, filePath: indexPath };
    }
  }

  return { forbidden: false, filePath: null };
}

function createDesktopServer(distDir, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const recentReports = [];

  const server = http.createServer(async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'bad_request' }));
      return;
    }

    if (method === 'GET' && parsedUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, runtime: 'electron-desktop' }));
      return;
    }

    if (method === 'POST' && parsedUrl.pathname === '/api/report-bug') {
      try {
        const body = await readJsonBody(req);
        const validation = validateBugPayload(body);
        if (!validation.ok) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: validation.reason }));
          return;
        }
        if (validation.honeypotTriggered) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, delivered: true }));
          return;
        }

        const now = Date.now();
        while (recentReports.length > 0 && now - recentReports[0] > 10 * 60 * 1000) {
          recentReports.shift();
        }
        if (recentReports.length >= 4) {
          res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'rate_limited' }));
          return;
        }
        recentReports.push(now);

        const report = validation.data;
        const subject = `[ECLIPSE PC EXE Bug] ${report.category.toUpperCase()}${
          report.location ? ` - ${report.location.slice(0, 48)}` : ''
        }`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9000);
        try {
          const upstream = await fetchImpl(
            `https://formsubmit.co/ajax/${CREATOR_BUG_REPORT_EMAIL}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                Origin: 'https://eclipse-the-last-arrow.app',
                Referer: 'https://eclipse-the-last-arrow.app/',
                'User-Agent': 'ECLIPSE-PC-EXE/1.0',
              },
              body: JSON.stringify({
                _subject: subject,
                _captcha: 'false',
                _template: 'table',
                Game: 'ECLIPSE — THE LAST ARROW (PC EXE)',
                Category: report.category,
                Locale: report.locale,
                Location: report.location || 'Not specified',
                Device: report.deviceInfo || 'PC Desktop EXE',
                Description: report.description,
              }),
              signal: controller.signal,
            }
          );

          if (upstream.ok) {
            const payload = await upstream.json().catch(() => null);
            if (!payload || payload.success === true || payload.success === 'true') {
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, delivered: true }));
              return;
            }
          }
        } finally {
          clearTimeout(timeout);
        }

        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'delivery_unavailable' }));
      } catch {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'delivery_unavailable' }));
      }
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const resolved = resolveSafeStaticFile(distDir, parsedUrl.pathname);
    if (resolved.forbidden) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!resolved.filePath) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved.filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHtml = ext === '.html';
    const cacheControl = isHtml
      ? 'no-store'
      : parsedUrl.pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    });

    if (method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolved.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });

  return server;
}

function listenDesktopServer(server, preferredPort = 43917) {
  return new Promise((resolve, reject) => {
    const tryListen = (port, allowFallback) => {
      const onError = (err) => {
        server.off('listening', onListening);
        if (allowFallback && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
          tryListen(0, false);
          return;
        }
        reject(err);
      };
      const onListening = () => {
        server.off('error', onError);
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        resolve(boundPort);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    };
    tryListen(preferredPort, preferredPort !== 0);
  });
}

module.exports = {
  createDesktopServer,
  listenDesktopServer,
  resolveSafeStaticFile,
  validateBugPayload,
};
