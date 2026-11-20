import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { X509Certificate } from 'node:crypto';
import { loadEnv } from 'vite';
import pg from 'pg';
import { applicationTables, verifyDatabase } from './check-database.mjs';
import { verifyContentSeed } from './check-content-seed.mjs';
import { verifyLearningApi } from './check-learning-api.mjs';
import { verifyStorage } from './check-storage.mjs';

const mode = process.argv[2] || 'check';
if (!['check', 'dry-run', 'apply', 'verify'].includes(mode)) throw new Error('Use check, dry-run, apply or verify');
const env = { ...loadEnv('development', process.cwd(), ''), ...process.env };
if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required in .env.local');
const url = new URL(env.DATABASE_URL);
const project = new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0];
if (!url.hostname.endsWith('.pooler.supabase.com') || url.port !== '5432' || decodeURIComponent(url.username) !== `postgres.${project}` || url.pathname !== '/postgres') {
  throw new Error('Expected the matching Supabase project session pooler on port 5432');
}
// Do not let connection-string SSL flags override strict verification.
for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
  if (url.searchParams.has(key)) throw new Error(`Remove ${key}; configure DATABASE_SSL_CA instead`);
}
let ca;
if (env.DATABASE_SSL_CA) ca = await readFile(resolve(env.DATABASE_SSL_CA), 'utf8');
else {
  const response = await fetch('https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt', { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Unable to download Supabase CA; set DATABASE_SSL_CA to a certificate downloaded from the project dashboard');
  ca = await response.text();
}
const certificate = new X509Certificate(ca);
if (!certificate.ca || Date.parse(certificate.validTo) < Date.now()) throw new Error('Invalid or expired CA certificate');
const client = new pg.Client({
  connectionString: url.href,
  connectionTimeoutMillis: 15000,
  application_name: 'futurelearn-schema-migration',
  ssl: { ca, rejectUnauthorized: true },
});

try {
  await client.connect();
  if (!client.connection.stream.authorized) throw new Error('Database TLS verification failed');
  console.log(`Connected to ${project} via session pooler; TLS certificate and hostname verified.`);
  const existing = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
  console.log('Public tables:', existing.rows.map(row => row.tablename).join(', ') || '(none)');
  if (mode === 'check') {
    console.log('Auth user count:', (await client.query('SELECT count(*) FROM auth.users')).rows[0].count);
  } else {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");
    await client.query('SELECT pg_advisory_xact_lock(20261120, 150000)');
    if (mode !== 'verify') {
      await client.query('CREATE SCHEMA IF NOT EXISTS private');
      await client.query('REVOKE ALL ON SCHEMA private FROM PUBLIC, anon');
      await client.query(`CREATE TABLE IF NOT EXISTS private.schema_migrations (
        version text PRIMARY KEY, checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
      await client.query('REVOKE ALL ON private.schema_migrations FROM PUBLIC, anon, authenticated');
      const files = (await readdir('supabase/migrations')).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
      for (const name of files) {
        const sql = (await readFile(`supabase/migrations/${name}`, 'utf8')).replace(/\r\n/g, '\n');
        const checksum = createHash('sha256').update(sql).digest('hex');
        const previous = await client.query('SELECT checksum FROM private.schema_migrations WHERE version=$1', [name]);
        if (previous.rowCount) {
          if (previous.rows[0].checksum !== checksum) throw new Error(`Applied migration changed: ${name}`);
          console.log('Already applied:', name);
          continue;
        }
        const overlap = existing.rows.filter(row => applicationTables.includes(row.tablename));
        if (name.endsWith('_initial_learning_schema.sql') && overlap.length) throw new Error('Existing application tables found without migration history; reconcile before applying');
        // The SQL file also runs standalone; this runner owns the outer transaction.
        const body = sql.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, '');
        const catalogTables = ['subjects', 'units', 'lessons', 'activities', 'vocabulary_items', 'badge_definitions'];
        const personalCounts = {};
        if (name.endsWith('_legacy_content_seed.sql')) {
          for (const table of applicationTables.filter(table => !catalogTables.includes(table))) {
            personalCounts[table] = (await client.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;
          }
        }
        await client.query(body);
        for (const [table, count] of Object.entries(personalCounts)) {
          const after = (await client.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;
          if (after !== count) throw new Error(`Catalog seed unexpectedly changed ${table}`);
        }
        await client.query('INSERT INTO private.schema_migrations(version,checksum) VALUES ($1,$2)', [name, checksum]);
        console.log(mode === 'dry-run' ? 'Previewed:' : 'Prepared:', name);
      }
    }
    await verifyDatabase(client);
    await verifyContentSeed(client);
    await verifyLearningApi(client);
    await verifyStorage(client);
    await client.query(mode === 'apply' ? 'COMMIT' : 'ROLLBACK');
    console.log(mode === 'apply' ? 'Committed schema and migration history. Verification fixtures were rolled back.' : 'Rolled back; no changes or test fixtures persisted.');
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  // Never print connection strings or parameter values containing credentials.
  console.error('Database operation failed:', error.code || error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
