import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config/env.js';
import { errorHandler, notFoundHandler, publicLimiter, requestLogger } from './middleware/http.js';
import matchesRouter from './routes/matches.js';
import catalogRouter from './routes/catalog.js';
import peopleRouter from './routes/people.js';
import { adminRouter, authRouter, healthRouter, publicRouter } from './routes/misc.js';
import { awardsAdminRouter, awardsPublicRouter } from './routes/awards.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Origins of the Android app's WebView: https://localhost normally; http://localhost for builds
// made for a plain-HTTP API on the local network (apps/viewer/scripts/cap-sync.mjs).
const APP_ORIGINS = ['https://localhost', 'http://localhost', 'capacitor://localhost'];

export function corsOrigin() {
  // Dev servers use localhost ports: anything goes outside production.
  if (!config.corsOrigins.length) return config.isProd ? APP_ORIGINS : true;
  return [...config.corsOrigins, ...APP_ORIGINS];
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('etag', false);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': ["'self'", 'ws:', 'wss:'],
        'upgrade-insecure-requests': config.isProd ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(cors({ origin: corsOrigin() }));
  app.use(compression({ threshold: 1024 }));
  // Small bodies everywhere except the one-off tournament import (a few hundred players).
  const smallJson = express.json({ limit: '100kb' });
  const importJson = express.json({ limit: '5mb' });
  app.use((req, res, next) => (req.path.startsWith('/api/admin/import/') ? importJson : smallJson)(req, res, next));
  app.use(requestLogger);

  const api = express.Router();
  api.use(publicLimiter);
  api.use(healthRouter);
  api.use('/auth', authRouter);
  api.use('/admin', adminRouter);
  api.use('/admin', peopleRouter);
  api.use('/admin', awardsAdminRouter);
  api.use('/matches', matchesRouter);
  api.use(catalogRouter);
  api.use(publicRouter);
  api.use(awardsPublicRouter);
  api.use(notFoundHandler);
  app.use('/api', api);

  if (config.serveStatic) mountStaticApps(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

/** Serve the built apps: viewer at /, admin at /admin, LED at /led, YouTube graphic at /youtube-score (each an SPA). */
function mountStaticApps(app) {
  const apps = [
    { mount: '/admin', dir: path.join(root, 'apps/admin/dist') },
    { mount: '/led', dir: path.join(root, 'apps/led/dist') },
    { mount: '/youtube-score', dir: path.join(root, 'apps/youtube-score/dist') },
    { mount: '/', dir: path.join(root, 'apps/viewer/dist') },
  ];
  for (const { mount, dir } of apps) {
    if (!fs.existsSync(path.join(dir, 'index.html'))) continue;
    // Hashed assets are immutable; index.html must always revalidate.
    app.use(mount, express.static(dir, {
      index: false,
      setHeaders: (res, file) => {
        res.set('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }));
    const indexHtml = path.join(dir, 'index.html');
    app.get(mount === '/' ? /^\/(?!api\/|socket\.io\/).*/ : new RegExp(`^${mount}(/.*)?$`), (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }
}
