// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { createApiServer } from './app.mjs';
import { createRateLimiter } from './rate-limit.mjs';
import { validateConsultationPayload } from './modules/consultations/consultations.validator.mjs';
import { createSecurity } from './shared/auth/index.mjs';
import { getCorsOrigins } from './shared/middleware/cors.mjs';

let activeServer: ReturnType<typeof createApiServer> | null = null;

async function startTestServer(overrides: {
  db?: Record<string, unknown>;
  limiter?: ReturnType<typeof createRateLimiter>;
  corsOrigin?: string | string[];
  trustProxy?: string | boolean;
  security?: ReturnType<typeof createSecurity>;
} = {}) {
  const db = {
    checkHealth: vi.fn(async () => ({
      connected: true,
      database: 'postgres',
      serverTime: '2026-12-18T14:00:00.000Z',
      publicTables: 16,
    })),
    getCatalogSummary: vi.fn(async () => ({
      subjects: 2,
      units: 8,
      lessons: 6,
      activities: 16,
      vocabulary_items: 30,
      badge_definitions: 12,
    })),
    insertConsultation: vi.fn(async payload => ({
      id: '11111111-2222-4333-8444-555555555555',
      status: 'new',
      created_at: '2026-12-18T14:00:00.000Z',
      ...payload,
    })),
    listConsultations: vi.fn(async () => []),
    ...overrides.db,
  };

  const server = createApiServer({
    db,
    consultationsRepository: { create: db.insertConsultation, list: db.listConsultations },
    security: overrides.security,
    corsOrigin: overrides.corsOrigin,
    trustProxy: overrides.trustProxy,
    consultationLimiter: overrides.limiter || createRateLimiter({ windowMs: 60_000, max: 3 }),
  });
  activeServer = server;

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, db };
}

afterEach(async () => {
  if (activeServer) {
    await new Promise<void>(resolve => activeServer!.close(() => resolve()));
    activeServer = null;
  }
});

describe('validateConsultationPayload', () => {
  it('accepts valid payload and strips non-digits from phone number', () => {
    const result = validateConsultationPayload({
      full_name: '  Nguyễn An  ',
      phone_number: '0912-345-678',
      consultation_class: ' Lớp 5 ',
      channel: 'school',
    });
    expect(result.valid).toBe(true);
    expect(result.data).toEqual({
      full_name: 'Nguyễn An',
      phone_number: '0912345678',
      consultation_class: 'Lớp 5',
      channel: 'school',
    });
  });

  it('rejects invalid phone, missing fields, and unknown channel', () => {
    const result = validateConsultationPayload({
      full_name: '',
      phone_number: '12345',
      consultation_class: '',
      channel: 'unknown',
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toMatchObject({
      full_name: expect.any(String),
      phone_number: expect.any(String),
      consultation_class: expect.any(String),
      channel: expect.any(String),
    });
  });
});

describe('Node.js API server', () => {
  it('returns database health status on GET /api/health', async () => {
    const { baseUrl, db } = await startTestServer();
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      ok: true,
      service: 'futurelearn-api',
      database: { connected: true, publicTables: 16 },
    });
    expect(db.checkHealth).toHaveBeenCalledTimes(1);
  });

  it('returns catalog counts on GET /api/catalog/summary', async () => {
    const { baseUrl } = await startTestServer();
    const res = await fetch(`${baseUrl}/api/catalog/summary`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      catalog: {
        subjects: 2,
        units: 8,
        lessons: 6,
        activities: 16,
        vocabulary_items: 30,
        badge_definitions: 12,
      },
    });
  });

  it('inserts valid consultation request and enforces rate limits', async () => {
    const { baseUrl, db } = await startTestServer({
      limiter: createRateLimiter({ windowMs: 60_000, max: 2 }),
    });
    const payload = {
      full_name: 'Nguyễn Minh An',
      phone_number: '0912345678',
      consultation_class: 'Lớp 3',
      channel: 'school',
    };

    const first = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(201);
    const created = await first.json();
    expect(created.ok).toBe(true);
    expect(created.id).toBe('11111111-2222-4333-8444-555555555555');
    expect(db.insertConsultation).toHaveBeenCalledWith(payload);

    const second = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(second.status).toBe(201);

    const third = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBeTruthy();
  });

  it('returns 400 for invalid consultation data or malformed JSON', async () => {
    const { baseUrl, db } = await startTestServer();

    const invalidData = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: '', phone_number: '123', consultation_class: '', channel: 'invalid' }),
    });
    expect(invalidData.status).toBe(400);
    const invalidBody = await invalidData.json();
    expect(invalidBody.ok).toBe(false);
    expect(invalidBody.errors.phone_number).toBeTruthy();

    const badJson = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    expect(badJson.status).toBe(400);
    expect(db.insertConsultation).not.toHaveBeenCalled();
  });

  it('returns 404 for unknown routes', async () => {
    const { baseUrl } = await startTestServer();
    const res = await fetch(`${baseUrl}/api/unknown`);
    expect(res.status).toBe(404);
  });

  it('rejects a supplied profile ID without calling the repository', async () => {
    const { baseUrl, db } = await startTestServer();
    const response = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'TEST - Ho so gia lap', phone_number: '0000000000',
        consultation_class: 'TEST - Lop 3', channel: 'other',
        profile_id: '11111111-2222-4333-8444-555555555555',
      }),
    });
    expect(response.status).toBe(400);
    expect((await response.json()).errors.profile_id).toBeTruthy();
    expect(db.insertConsultation).not.toHaveBeenCalled();
  });

  it('normalizes inputs and ignores caller-supplied status and IDs', async () => {
    const { baseUrl, db } = await startTestServer();
    const response = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: '  TEST - Ho so gia lap  ', phone_number: '0000-000-000',
        consultation_class: '  TEST - Lop 3  ', channel: ' other ',
        status: 'resolved', id: 'caller-supplied-id',
      }),
    });
    expect(response.status).toBe(201);
    expect(db.insertConsultation).toHaveBeenCalledWith({
      full_name: 'TEST - Ho so gia lap', phone_number: '0000000000',
      consultation_class: 'TEST - Lop 3', channel: 'other',
    });
    expect((await response.json()).status).toBe('new');
  });

  it.each(['null', '[]', '123', '"text"'])('rejects a non-object body: %s', async body => {
    const { baseUrl, db } = await startTestServer();
    const response = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    });
    expect(response.status).toBe(400);
    expect((await response.json()).errors._form).toBeTruthy();
    expect(db.insertConsultation).not.toHaveBeenCalled();
  });

  it('does not report success or expose database details when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { baseUrl } = await startTestServer({
      db: { insertConsultation: vi.fn().mockRejectedValue(new Error('private database detail')) },
    });
    const response = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'TEST - Ho so gia lap', phone_number: '0000000000',
        consultation_class: 'TEST - Lop 3', channel: 'other',
      }),
    });
    expect(response.status).toBe(500);
    const result = await response.json();
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('private database detail');
    expect(result.id).toBeUndefined();
  });

  it('rejects oversized JSON before writing to the database', async () => {
    const { baseUrl, db } = await startTestServer();
    const res = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: 'a'.repeat(17 * 1024) }),
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ ok: false, message: 'Dữ liệu gửi lên quá lớn.' });
    expect(db.insertConsultation).not.toHaveBeenCalled();
  });

  it('requires JSON content type for consultation intake', async () => {
    const { baseUrl, db } = await startTestServer();
    const res = await fetch(`${baseUrl}/api/consultations`, { method: 'POST', body: '{}' });
    expect(res.status).toBe(415);
    expect((await res.json()).ok).toBe(false);
    expect(db.insertConsultation).not.toHaveBeenCalled();
  });

  it('preserves CORS preflight and response headers', async () => {
    const corsOrigin = 'https://learn.example';
    const { baseUrl } = await startTestServer({ corsOrigin });
    const preflight = await fetch(`${baseUrl}/api/consultations`, {
      method: 'OPTIONS',
      headers: { Origin: corsOrigin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(corsOrigin);
    expect(preflight.headers.get('access-control-allow-methods')).toContain('POST');
    expect(preflight.headers.get('access-control-allow-headers')).toBe('Content-Type, Authorization');
    const response = await fetch(`${baseUrl}/api/health/`, { headers: { Origin: corsOrigin } });
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(corsOrigin);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-powered-by')).toBeNull();
    expect(response.headers.get('etag')).toBeNull();
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'])(
    'accepts a browser preflight and public POST from %s', async origin => {
      const { baseUrl, db } = await startTestServer({ corsOrigin: getCorsOrigins({ NODE_ENV: 'development' }) });
      const preflight = await fetch(`${baseUrl}/api/consultations`, {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
      });
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get('access-control-allow-origin')).toBe(origin);
      const response = await fetch(`${baseUrl}/api/consultations`, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: 'TEST - Client form', phone_number: '0000000000', consultation_class: 'TEST - Lop 3', channel: 'other' }),
      });
      expect(response.status).toBe(201);
      expect(response.headers.get('access-control-allow-origin')).toBe(origin);
      expect(response.headers.get('vary')).toContain('Origin');
      expect((await response.json()).ok).toBe(true);
      expect(db.insertConsultation).toHaveBeenCalledTimes(1);
    },
  );

  it('returns the matching origin when multiple client origins are configured', async () => {
    const { baseUrl } = await startTestServer({ corsOrigin: getCorsOrigins({ API_CORS_ORIGIN: 'https://one.example, https://two.example', NODE_ENV: 'production' }) });
    const response = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'https://two.example' } });
    expect(response.headers.get('access-control-allow-origin')).toBe('https://two.example');
    await response.json();
  });

  it('does not grant browser access to unconfigured production origins', async () => {
    const { baseUrl } = await startTestServer({ corsOrigin: getCorsOrigins({ NODE_ENV: 'production' }) });
    const response = await fetch(`${baseUrl}/api/consultations`, {
      method: 'OPTIONS', headers: { Origin: 'https://unconfigured.example', 'Access-Control-Request-Method': 'POST' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('returns a JSON error when an async database operation rejects', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { baseUrl } = await startTestServer({
      db: { checkHealth: vi.fn().mockRejectedValue(new Error('private database detail')) },
    });
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      ok: false,
      message: 'Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.',
    });
  });

  it('does not trust forwarded IP headers by default', async () => {
    const { baseUrl } = await startTestServer({
      limiter: createRateLimiter({ windowMs: 60_000, max: 1 }),
    });
    for (const [ip, expectedStatus] of [['192.0.2.1', 400], ['192.0.2.2', 429]] as const) {
      const res = await fetch(`${baseUrl}/api/consultations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: '{}',
      });
      expect(res.status).toBe(expectedStatus);
      await res.json();
    }
  });

  it('uses forwarded client IPs behind an explicitly trusted proxy', async () => {
    const { baseUrl } = await startTestServer({
      trustProxy: 'loopback',
      limiter: createRateLimiter({ windowMs: 60_000, max: 1 }),
    });
    for (const ip of ['192.0.2.1', '192.0.2.2']) {
      const res = await fetch(`${baseUrl}/api/consultations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: '{}',
      });
      expect(res.status).toBe(400);
      await res.json();
    }
  });
});
