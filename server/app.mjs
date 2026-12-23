/** Express API for the learning catalog, health checks and consultation intake. */
import http from 'node:http';
import express from 'express';
import { createConsultationsModule } from './modules/consultations/index.mjs';
import { createRateLimiter } from './rate-limit.mjs';
import { createSecurity } from './shared/auth/index.mjs';

export function createApiApp({
  db,
  consultationsRepository,
  security = createSecurity(),
  corsOrigin = '',
  trustProxy = false,
  consultationLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 }),
}) {
  if (!db) throw new Error('createApiApp requires a db adapter.');

  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('case sensitive routing', true);
  app.set('trust proxy', trustProxy);

  app.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    if (corsOrigin) {
      res.set({
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', async (req, res) => {
    const database = await db.checkHealth();
    res.json({ ok: true, service: 'futurelearn-api', database });
  });

  app.get('/api/catalog/summary', async (req, res) => {
    const catalog = await db.getCatalogSummary();
    res.json({ ok: true, catalog });
  });

  app.use('/api/consultations', createConsultationsModule({
    repository: consultationsRepository,
    limiter: consultationLimiter,
    security,
  }));

  app.use((req, res) => {
    res.status(404).json({ ok: false, message: 'Không tìm thấy endpoint.' });
  });

  // Express 5 forwards rejected async handlers and JSON parser errors here.
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number(error.status || error.statusCode);
    const statusCode = Number.isInteger(status) && status >= 400 && status < 500 ? status : 500;
    if (statusCode === 500) {
      console.error(`API error on ${req.method} ${req.path}:`, error.code || error.message);
    }
    const messages = {
      400: 'Dữ liệu JSON không hợp lệ.',
      413: 'Dữ liệu gửi lên quá lớn.',
      415: 'Định dạng dữ liệu không được hỗ trợ.',
    };
    res.status(statusCode).json({
      ok: false,
      message: messages[statusCode] || 'Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.',
    });
  });

  return app;
}

/** Keep the HTTP server interface for startup, shutdown and existing callers. */
export function createApiServer(options) {
  return http.createServer(createApiApp(options));
}
