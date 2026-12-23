// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiServer } from '../../app.mjs';
import { createSecurity } from './index.mjs';

let server: ReturnType<typeof createApiServer> | undefined;
afterEach(async () => {
  if (server?.listening) await new Promise<void>(resolve => server!.close(() => resolve()));
});

async function start({ user = { id: 'test-manager' }, error = null, managers = 'test-manager', configured = true }:
  { user?: any; error?: any; managers?: string; configured?: boolean } = {}) {
  const authClient = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user }, error }) } };
  const repository = { create: vi.fn(), list: vi.fn().mockResolvedValue([]) };
  const security = createSecurity(configured ? {
    env: { CONSULTATION_MANAGER_IDS: managers }, authClient,
  } : {});
  server = createApiServer({ db: {}, consultationsRepository: repository, security });
  await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}/api/consultations`, repository, authClient };
}

describe('consultation list authentication and permissions', () => {
  it('rejects requests without a Bearer token before accessing the database', async () => {
    const { url, repository, authClient } = await start();
    const response = await fetch(url);
    expect(response.status).toBe(401);
    expect((await response.json()).ok).toBe(false);
    expect(authClient.auth.getUser).not.toHaveBeenCalled();
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('rejects an invalid token before accessing the database', async () => {
    const { url, repository } = await start({ user: null, error: { status: 401 } });
    const response = await fetch(url, { headers: { Authorization: 'Bearer invalid-token' } });
    expect(response.status).toBe(401);
    expect((await response.json()).ok).toBe(false);
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('rejects ordinary users even if they claim an admin role in user metadata', async () => {
    const { url, repository } = await start({ user: { id: 'ordinary-user', user_metadata: { role: 'admin' } } });
    const response = await fetch(url, { headers: { Authorization: 'Bearer user-token' } });
    expect(response.status).toBe(403);
    expect((await response.json()).ok).toBe(false);
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('denies access when no managers have been configured', async () => {
    const { url, repository } = await start({ managers: '' });
    const response = await fetch(url, { headers: { Authorization: 'Bearer manager-token' } });
    expect(response.status).toBe(403);
    await response.json();
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('returns the list and count to a verified manager', async () => {
    const { url, repository, authClient } = await start({ managers: ' other-manager, test-manager ' });
    const items = [{ id: 'test-request', full_name: 'TEST - Ho so gia lap', phone_number: '0000000000' }];
    repository.list.mockResolvedValue(items);
    const response = await fetch(url, { headers: { Authorization: 'Bearer manager-token' } });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, data: items, count: 1 });
    expect(authClient.auth.getUser).toHaveBeenCalledWith('manager-token');
    expect(repository.list).toHaveBeenCalledTimes(1);
  });

  it('returns a JSON error without private details when the list query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { url, repository } = await start();
    repository.list.mockRejectedValue(new Error('private database detail'));
    const response = await fetch(url, { headers: { Authorization: 'Bearer manager-token' } });
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(JSON.stringify(body)).not.toContain('private database detail');
  });

  it('keeps data inaccessible when authentication configuration is missing', async () => {
    const { url, repository } = await start({ configured: false });
    const response = await fetch(url, { headers: { Authorization: 'Bearer manager-token' } });
    expect(response.status).toBe(503);
    await response.json();
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('keeps data inaccessible when Supabase Auth is unavailable', async () => {
    const { url, repository } = await start({ user: null, error: { status: 503 } });
    const response = await fetch(url, { headers: { Authorization: 'Bearer manager-token' } });
    expect(response.status).toBe(503);
    await response.json();
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('does not grant an undeclared permission', () => {
    const security = createSecurity({ env: { CONSULTATION_MANAGER_IDS: 'test-manager' } });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    security.requirePermission('consultations:delete')({ user: { id: 'test-manager' } }, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
