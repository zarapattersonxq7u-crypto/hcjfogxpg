import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from './errors.js';
import { createUpstream } from './upstream.js';
import { createRepository } from './repository.js';
import { baghdadDateKey } from './baghdad.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STATIC_DIR = path.resolve(__dirname, '..', 'dist');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'",
      "connect-src 'self'",
      "font-src 'self' data:",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  );
  next();
}

function singleQueryValue(value) {
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

export function createApp({ repository, staticDir = DEFAULT_STATIC_DIR } = {}) {
  const repo = repository || createRepository({ upstream: createUpstream() });
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (req, res) => {
    const config = repo.config();
    res.json({ ok: true, providerConfigured: config.provider.configured, timezone: config.timezone });
  });

  app.get('/api/config', (req, res) => {
    res.json(repo.config());
  });

  app.get('/api/fixtures', async (req, res) => {
    const date = singleQueryValue(req.query.date);
    const leagueId = singleQueryValue(req.query.leagueId);
    res.json(await repo.fixturesByDate(date || baghdadDateKey(new Date()), { leagueId: leagueId || null }));
  });

  app.get('/api/live', async (req, res) => {
    res.json(await repo.liveFixtures());
  });

  app.get('/api/fixture/:id', async (req, res) => {
    res.json(await repo.fixtureDetails(req.params.id));
  });

  app.get('/api/leagues', async (req, res) => {
    res.json(await repo.leagues());
  });

  app.get('/api/leagues/:key', async (req, res) => {
    res.json(await repo.leagueByKey(req.params.key));
  });

  app.get('/api/leagues/:key/overview', async (req, res) => {
    res.json(await repo.leagueOverview(req.params.key));
  });

  app.get('/api/search', async (req, res) => {
    res.json(await repo.search(singleQueryValue(req.query.q)));
  });

  app.get('/api/team-fixtures', async (req, res) => {
    res.json(await repo.teamFixtures(singleQueryValue(req.query.id)));
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'المسار المطلوب غير موجود.' } });
  });

  if (fs.existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        index: false,
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    // SPA fallback for client-side routes.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    const isAppError = error instanceof AppError;
    const status = isAppError ? error.status : 500;
    const code = isAppError ? error.code : 'INTERNAL_ERROR';
    const message = isAppError ? error.userMessage : 'حدث خطأ غير متوقع في الخادم. حاول مرة أخرى.';
    if (!isAppError) console.error('[api] unexpected error:', error);
    if (res.headersSent) return;
    res.status(status).json({ error: { code, message } });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    const config = createRepository({ upstream: createUpstream() }).config();
    console.log(`[tv-sports] listening on 0.0.0.0:${port}`);
    console.log(`[tv-sports] provider=${config.provider.name} configured=${config.provider.configured} keySource=${config.provider.keySource}`);
  });
}
