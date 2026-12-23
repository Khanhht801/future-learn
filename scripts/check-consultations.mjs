/** HTTP + real database smoke test. All fictional data is rolled back. */
import assert from 'node:assert/strict';
import { createApiServer } from '../server/app.mjs';
import { createDatabasePool, checkDatabaseHealth, getCatalogSummary } from '../server/db.mjs';
import { createConsultationsRepository } from '../server/modules/consultations/index.mjs';
import { createSecurity } from '../server/shared/auth/index.mjs';

const pool = await createDatabasePool();
let client;
let server;
let createdId;
try {
  client = await pool.connect();
  await client.query('BEGIN');
  await client.query("SET LOCAL statement_timeout = '10s'");
  server = createApiServer({
    db: {
      checkHealth: () => checkDatabaseHealth(client),
      getCatalogSummary: () => getCatalogSummary(client),
    },
    consultationsRepository: createConsultationsRepository(client),
    // Only this test process uses a fictional identity; database queries are real.
    security: createSecurity({
      env: { CONSULTATION_MANAGER_IDS: 'fixture-manager' },
      authClient: { auth: { getUser: async token => ({
        data: { user: token === 'fixture-token' ? { id: 'fixture-manager' } : null }, error: null,
      }) } },
    }),
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const sample = {
    full_name: 'TEST - Consultation rollback',
    phone_number: '0000000000',
    consultation_class: 'TEST - Lop 3',
    channel: 'other',
  };
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/consultations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sample),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, 'new');
  createdId = body.id;
  const { rows } = await client.query(
    'SELECT profile_id, full_name, phone_number, consultation_class, channel, status FROM public.consultation_requests WHERE id = $1',
    [createdId],
  );
  assert.deepEqual(rows, [{ profile_id: null, ...sample, status: 'new' }]);
  console.log('POST /api/consultations: HTTP 201; fictional data matched the database record.');
  const listResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/consultations`, {
    headers: { Authorization: 'Bearer fixture-token' },
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  assert.equal(list.ok, true);
  assert.equal(list.count, list.data.length);
  assert.ok(list.data.length <= 50);
  assert.ok(list.data.some(item => item.id === createdId && item.phone_number === sample.phone_number));
  console.log('GET /api/consultations: HTTP 200; list contains the fixture (mocked Auth, real database).');
} finally {
  try {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    if (client) {
      await client.query('ROLLBACK');
      if (createdId) {
        const result = await client.query('SELECT id FROM public.consultation_requests WHERE id = $1', [createdId]);
        assert.equal(result.rowCount, 0);
        console.log('Rollback verified: no test record remains.');
      }
    }
  } finally {
    client?.release();
    await pool.end();
  }
}
