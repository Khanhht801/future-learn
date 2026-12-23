#!/usr/bin/env node
/**
 * Entry point for the FutureLearn Express API server.
 *
 * Starts the HTTP API connected to the project's PostgreSQL database via pg.Pool.
 * Default address: http://127.0.0.1:3001 (override with API_HOST / API_PORT).
 */
import { createApiServer } from './app.mjs';
import { createConsultationsRepository } from './modules/consultations/index.mjs';
import { createSecurity } from './shared/auth/index.mjs';
import { getCorsOrigins } from './shared/middleware/cors.mjs';
import {
  checkDatabaseHealth,
  createDatabasePool,
  getCatalogSummary,
  loadServerEnv,
} from './db.mjs';

const env = loadServerEnv();
const host = env.API_HOST || '127.0.0.1';
const port = Number(env.API_PORT || 3001);
const corsOrigin = getCorsOrigins(env);
const trustProxy = env.API_TRUST_PROXY?.trim() || false;

const pool = await createDatabasePool(env);
const server = createApiServer({
  corsOrigin,
  trustProxy,
  security: createSecurity({ env }),
  consultationsRepository: createConsultationsRepository(pool),
  db: {
    checkHealth: () => checkDatabaseHealth(pool),
    getCatalogSummary: () => getCatalogSummary(pool),
  },
});

server.listen(port, host, () => {
  console.log(`FutureLearn Express API listening at http://${host}:${port}`);
  console.log('Endpoints: GET /api/health, GET /api/catalog/summary, GET/POST /api/consultations');
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}, shutting down API server...`);
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
