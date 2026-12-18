/**
 * Shared Node.js PostgreSQL connection pool and query layer for FutureLearn.
 *
 * Connects to the existing Supabase PostgreSQL database via DATABASE_URL
 * (strict TLS verification for Supabase pooler) or a local PostgreSQL instance.
 *
 * CLI check:
 *   node server/db.mjs --check
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { X509Certificate } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import pg from 'pg';

const SUPABASE_CA_URL = 'https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt';

export function loadServerEnv(cwd = process.cwd()) {
  return { ...loadEnv('development', cwd, ''), ...process.env };
}

async function resolveSslConfig(url, env) {
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  const isSupabasePooler = url.hostname.endsWith('.pooler.supabase.com');

  if (isSupabasePooler) {
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
      if (url.searchParams.has(key)) {
        throw new Error(`Remove ${key} from DATABASE_URL; configure DATABASE_SSL_CA instead.`);
      }
    }
    let ca;
    if (env.DATABASE_SSL_CA) {
      ca = await readFile(resolve(env.DATABASE_SSL_CA), 'utf8');
    } else {
      const response = await fetch(SUPABASE_CA_URL, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) {
        throw new Error(
          'Không thể tải chứng chỉ CA của Supabase. Hãy đặt DATABASE_SSL_CA trỏ tới file .crt đã tải từ Supabase Dashboard.',
        );
      }
      ca = await response.text();
    }
    const cert = new X509Certificate(ca);
    if (!cert.ca || Date.parse(cert.validTo) < Date.now()) {
      throw new Error('Chứng chỉ CA của database không hợp lệ hoặc đã hết hạn.');
    }
    return { ca, rejectUnauthorized: true };
  }

  if (env.DATABASE_SSL_CA) {
    const ca = await readFile(resolve(env.DATABASE_SSL_CA), 'utf8');
    return { ca, rejectUnauthorized: true };
  }

  return isLocalHost ? false : { rejectUnauthorized: true };
}

export async function createDatabasePool(customEnv) {
  const env = customEnv || loadServerEnv();
  if (!env.DATABASE_URL) {
    throw new Error('Thiếu DATABASE_URL trong .env.local hoặc biến môi trường.');
  }
  const url = new URL(env.DATABASE_URL);
  const ssl = await resolveSslConfig(url, env);
  const max = Math.max(1, Math.min(30, Number(env.DATABASE_POOL_MAX) || 10));

  const pool = new pg.Pool({
    connectionString: url.href,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    application_name: 'futurelearn-node-api',
    ssl,
  });

  pool.on('error', error => {
    console.error('Unexpected PostgreSQL pool error:', error.code || error.message);
  });

  return pool;
}

export async function checkDatabaseHealth(pool) {
  const [{ rows: infoRows }, { rows: tableRows }] = await Promise.all([
    pool.query('SELECT now() AS server_time, current_database() AS database_name'),
    pool.query("SELECT count(*)::int AS table_count FROM pg_tables WHERE schemaname = 'public'"),
  ]);
  return {
    connected: true,
    database: infoRows[0]?.database_name || 'postgres',
    serverTime: infoRows[0]?.server_time || new Date().toISOString(),
    publicTables: tableRows[0]?.table_count ?? 0,
  };
}

export async function insertConsultationRequest(pool, payload) {
  const { rows } = await pool.query(
    `INSERT INTO public.consultation_requests
      (profile_id, full_name, phone_number, consultation_class, channel)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, status, created_at`,
    [
      payload.profile_id || null,
      payload.full_name,
      payload.phone_number,
      payload.consultation_class,
      payload.channel,
    ],
  );
  return rows[0];
}

export async function getCatalogSummary(pool) {
  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM public.subjects WHERE is_published = true) AS subjects,
      (SELECT count(*)::int FROM public.units WHERE is_published = true) AS units,
      (SELECT count(*)::int FROM public.lessons WHERE is_published = true) AS lessons,
      (SELECT count(*)::int FROM public.activities WHERE is_published = true) AS activities,
      (SELECT count(*)::int FROM public.vocabulary_items WHERE is_published = true) AS vocabulary_items,
      (SELECT count(*)::int FROM public.badge_definitions WHERE is_published = true) AS badge_definitions
  `);
  return rows[0];
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isDirectRun && process.argv.includes('--check')) {
  let pool;
  try {
    pool = await createDatabasePool();
    const health = await checkDatabaseHealth(pool);
    const catalog = await getCatalogSummary(pool);
    console.log('PostgreSQL connected:', JSON.stringify({ health, catalog }, null, 2));
  } catch (error) {
    console.error('PostgreSQL check failed:', error.code || error.message);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
