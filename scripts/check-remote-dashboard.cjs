const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const { loadEnv } = await import('vite');
  const env = loadEnv('development', process.cwd());
  const base = process.env.BASE_URL || 'http://127.0.0.1:4188';
  const tables = {};
  for (const table of ['subjects', 'units', 'lessons', 'activities', 'vocabulary_items', 'badge_definitions']) {
    const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${table}?select=*`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(15000) });
    assert(response.ok, `Live catalog request failed: ${table}`);
    tables[table] = await response.json();
    console.log('Catalog loaded:', table, tables[table].length);
  }
  assert.equal(tables.vocabulary_items.length, 30);
  tables.units.find(u => u.slug === 'animals').title = 'Động vật từ Supabase';
  const owner = '10000000-0000-4000-8000-000000000001';
  const learner = '10000000-0000-4000-8000-000000000002';
  tables.learners = [{ id: learner, display_name: 'Học viên kiểm thử', grade: 3, timezone: 'Asia/Bangkok' }];
  tables.learner_memberships = [{ learner_id: learner, profile_id: owner, role: 'owner' }];
  for (const table of ['activity_progress', 'exercise_attempts', 'vocabulary_progress', 'reward_events', 'learner_badges', 'learning_goals']) tables[table] = [];
  const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'msedge' });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const session = { access_token: `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: owner, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`, refresh_token: 'test', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: owner, email: 'test@example.invalid', app_metadata: {}, user_metadata: { full_name: 'Học viên kiểm thử' }, aud: 'authenticated', created_at: new Date().toISOString() } };
    await context.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), { key: `sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`, session });
    let failSave = false, failRead = false;
    await context.route(`${env.VITE_SUPABASE_URL}/rest/v1/**`, async route => {
      const url = new URL(route.request().url());
      const table = url.pathname.split('/').at(-1);
      if (failRead && table === 'activities') return route.fulfill({ status: 503, json: { message: 'Test offline' } });
      if (url.pathname.includes('/rpc/')) {
        const body = route.request().postDataJSON() || {};
        if (table === 'ensure_default_learner') return route.fulfill({ json: learner });
        if (table === 'save_vocabulary_learning') {
          if (failSave) return route.fulfill({ status: 503, json: { message: 'Test offline' } });
          const activity = tables.activities.find(a => a.id === body.p_activity);
          for (const slug of body.p_learned) {
            const word = tables.vocabulary_items.find(w => w.lesson_id === activity.lesson_id && w.slug === slug);
            if (!tables.vocabulary_progress.some(p => p.vocabulary_item_id === word.id)) tables.vocabulary_progress.push({ learner_id: learner, vocabulary_item_id: word.id, learned_at: new Date().toISOString() });
          }
          tables.activity_progress = [{ learner_id: learner, activity_id: activity.id, status: 'in_progress', resume_state: { current: body.p_current }, updated_at: new Date().toISOString(), started_at: new Date().toISOString(), completed_at: null }];
        }
        return route.fulfill({ json: null });
      }
      return route.fulfill({ json: tables[table] || [] });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    for (const route of ['dashboard/', 'dashboard/english/', 'dashboard/math/', 'dashboard/math/mercury/', 'dashboard/badges/', 'dashboard/parents/', 'dashboard/english/animals/', 'dashboard/english/fruit/', 'dashboard/english/colors/']) {
      await page.goto(`${base}/${route}`);
      await page.locator('.app-header').waitFor();
      console.log('Rendered:', route);
      assert.equal(await page.locator('[data-reward-count]').textContent(), '0');
      assert.equal(await page.locator('.dashboard-skeleton').count(), 0);
    }
    await page.goto(`${base}/dashboard/english/`);
    await page.getByRole('heading', { name: 'Động vật từ Supabase', exact: true }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/dashboard/english/animals/`);
    await page.locator('.app-header').waitFor();
    failSave = true;
    await page.locator('[data-next]').click();
    await page.getByRole('button', { name: 'Thử lưu lại' }).waitFor();
    failSave = false;
    await page.getByRole('button', { name: 'Thử lưu lại' }).click();
    await page.locator('.sync-status').waitFor({ state: 'detached' });
    await page.reload();
    await page.locator('.app-header').waitFor();
    assert.equal(await page.locator('[data-ring-count]').textContent(), '1/10');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    failRead = true;
    await page.reload();
    await page.getByRole('heading', { name: 'Chưa tải được góc học tập' }).waitFor();
    failRead = false;
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await page.locator('.app-header').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    const guest = await browser.newPage();
    await guest.goto(`${base}/dashboard/`);
    await guest.waitForURL(/\?login=1/);
    await guest.getByRole('dialog').waitFor();
    console.log('Browser checks passed: live published catalog fetched; 9 routes; zero demo rewards; remote titles; save retry/reload; mobile overflow; failed-load retry; unauthenticated redirect. Auth and private API responses are mocked; no real learner data was written.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
