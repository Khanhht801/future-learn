#!/usr/bin/env node
/**
 * Automated full-page screenshot & UI audit tool for FutureLearn.
 *
 * Captures all 10 routes (landing + 9 dashboard pages) across viewports,
 * checks for horizontal overflow, broken images, and console/page errors,
 * and outputs PNGs + report.json + gallery index.html.
 *
 * Works both online (live Supabase catalog & Storage) and offline (automatic
 * fallback to local catalog modules in src/dashboard/data/ and local image
 * files mapped via supabase/website-images.json).
 *
 * Usage:
 *   npm run screenshots
 *   node scripts/screenshot-pages.mjs --viewports desktop,mobile --out screenshots
 *   node scripts/screenshot-pages.mjs --pages landing,dashboard-home --offline
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer as createViteServer, loadEnv } from 'vite';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

const ALL_PAGES = [
  { id: 'landing', label: 'Trang chủ (Landing)', path: '/' },
  { id: 'dashboard-home', label: 'Góc học tập', path: '/dashboard/' },
  { id: 'dashboard-math', label: 'Hành tinh Toán', path: '/dashboard/math/' },
  { id: 'dashboard-math-mercury', label: 'Toán – Sao Thủy', path: '/dashboard/math/mercury/' },
  { id: 'dashboard-english', label: 'Đảo tiếng Anh', path: '/dashboard/english/' },
  { id: 'dashboard-english-animals', label: 'Từ vựng – Động vật', path: '/dashboard/english/animals/' },
  { id: 'dashboard-english-fruit', label: 'Từ vựng – Trái cây', path: '/dashboard/english/fruit/' },
  { id: 'dashboard-english-colors', label: 'Từ vựng – Màu sắc', path: '/dashboard/english/colors/' },
  { id: 'dashboard-badges', label: 'Bộ sưu tập huy hiệu', path: '/dashboard/badges/' },
  { id: 'dashboard-parents', label: 'Góc phụ huynh', path: '/dashboard/parents/' },
];

const VIEWPORT_PRESETS = {
  desktop: { name: 'desktop', width: 1440, height: 900 },
  tablet: { name: 'tablet', width: 768, height: 1024 },
  mobile: { name: 'mobile', width: 390, height: 844 },
};

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};

function parseArgs(argv) {
  const opts = {
    outDir: path.join(ROOT, 'screenshots'),
    baseUrl: process.env.BASE_URL || '',
    port: Number(process.env.PORT || 4179),
    viewports: ['desktop', 'mobile'],
    pages: null,
    channel: process.env.BROWSER_CHANNEL || '',
    fullPage: true,
    offline: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) opts.outDir = path.resolve(ROOT, argv[++i]);
    else if (arg === '--url' && argv[i + 1]) opts.baseUrl = argv[++i].replace(/\/$/, '');
    else if (arg === '--port' && argv[i + 1]) opts.port = Number(argv[++i]);
    else if (arg === '--viewports' && argv[i + 1]) opts.viewports = argv[++i].split(',').map(v => v.trim()).filter(Boolean);
    else if (arg === '--pages' && argv[i + 1]) opts.pages = argv[++i].split(',').map(v => v.trim()).filter(Boolean);
    else if (arg === '--channel' && argv[i + 1]) opts.channel = argv[++i];
    else if (arg === '--viewport-only') opts.fullPage = false;
    else if (arg === '--offline') opts.offline = true;
    else if (arg === '--help' || arg === '-h') {
      console.log([
        'Usage: node scripts/screenshot-pages.mjs [options]',
        '',
        'Options:',
        '  --out <dir>              Output directory (default: screenshots)',
        '  --url <baseUrl>          Use an already running server instead of starting vite preview',
        '  --port <port>            Port for auto-started vite preview (default: 4179)',
        '  --viewports <list>       Comma-separated: desktop,tablet,mobile (default: desktop,mobile)',
        '  --pages <list>           Comma-separated page ids (default: all 10 pages)',
        '  --channel <name>         Browser channel: chrome, msedge, or empty for bundled Chromium',
        '  --viewport-only          Capture only above-the-fold viewport instead of full page',
        '  --offline                Skip live Supabase requests and serve local catalog/assets directly',
        '',
        `Available pages: ${ALL_PAGES.map(p => p.id).join(', ')}`,
      ].join('\n'));
      process.exit(0);
    }
  }
  return opts;
}

function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE);
  candidates.push('playwright', 'playwright-core');

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const npxDir = path.join(localAppData, 'npm-cache', '_npx');
    if (fs.existsSync(npxDir)) {
      for (const entry of fs.readdirSync(npxDir)) {
        const pwPath = path.join(npxDir, entry, 'node_modules', 'playwright');
        if (fs.existsSync(pwPath)) candidates.push(pwPath);
      }
    }
  }

  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // try next
    }
  }
  throw new Error(
    'Không tìm thấy Playwright. Hãy cài `npm i -D playwright` hoặc đặt biến môi trường `PLAYWRIGHT_MODULE`.',
  );
}

async function launchBrowser(playwright, preferredChannel) {
  const channels = preferredChannel ? [preferredChannel] : ['msedge', 'chrome', undefined];
  let lastError;
  for (const channel of channels) {
    try {
      return await playwright.chromium.launch({
        headless: true,
        ...(channel ? { channel } : {}),
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, res => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server at ${url} did not respond within ${timeoutMs}ms`));
        } else {
          setTimeout(attempt, 250);
        }
      });
    };
    attempt();
  });
}

async function startPreviewServer(port) {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    throw new Error('Thư mục dist/ chưa có bản build. Hãy chạy `npm run build` trước.');
  }
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let stderr = '';
  child.stderr.on('data', chunk => {
    stderr += chunk.toString();
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForServer(baseUrl);
  } catch (error) {
    child.kill();
    throw new Error(`${error.message}\n${stderr}`);
  }
  return {
    baseUrl,
    stop: () =>
      new Promise(resolve => {
        child.once('exit', resolve);
        child.kill();
        setTimeout(resolve, 1500);
      }),
  };
}

function loadLocalImageMap() {
  const manifestPath = path.join(ROOT, 'supabase', 'website-images.json');
  const map = new Map();
  if (!fs.existsSync(manifestPath)) return map;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const image of manifest.images || []) {
    if (image.publicUrl && image.source) {
      const absPath = path.resolve(ROOT, image.source);
      if (fs.existsSync(absPath)) map.set(image.publicUrl, absPath);
    }
  }
  return map;
}

async function buildLocalCatalogTables() {
  const server = await createViteServer({
    configFile: false,
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, watch: null },
  });
  try {
    const [{ data: math }, { data: english }, mercury, { data: badges }] = await Promise.all([
      server.ssrLoadModule('/src/dashboard/data/math.ts'),
      server.ssrLoadModule('/src/dashboard/data/english.ts'),
      server.ssrLoadModule('/src/dashboard/data/mercury.ts'),
      server.ssrLoadModule('/src/dashboard/data/badges.ts'),
    ]);

    let seq = 1;
    const nextId = prefix => `${prefix}-${seq++}`;
    const resolveAsset = (base, rel) =>
      decodeURIComponent(new URL(rel, `https://seed.invalid/${base}/`).pathname.slice(1));

    const tables = {
      subjects: [],
      units: [],
      lessons: [],
      activities: [],
      vocabulary_items: [],
      badge_definitions: [],
    };

    const mathSub = { id: nextId('sub'), slug: 'math', title: 'Hành tinh Toán', position: 0, is_published: true };
    const engSub = { id: nextId('sub'), slug: 'english', title: 'Đảo tiếng Anh', position: 1, is_published: true };
    tables.subjects.push(mathSub, engSub);

    const mathUnits = new Map();
    for (const [position, stage] of math.stages.entries()) {
      const u = {
        id: nextId('unit'),
        subject_id: mathSub.id,
        slug: stage.id,
        title: stage.title,
        description: stage.planetName,
        image_path: resolveAsset('dashboard/math', `./assets/planet-${stage.planet}.svg`),
        position,
        is_published: ['numbers', 'addition'].includes(stage.id),
      };
      tables.units.push(u);
      mathUnits.set(stage.id, u);
    }

    const numbersLesson = {
      id: nextId('lesson'),
      unit_id: mathUnits.get('numbers').id,
      slug: 'numbers',
      title: 'Làm quen với số',
      description: 'Sáu nhiệm vụ khám phá Sao Thủy.',
      is_published: true,
    };
    tables.lessons.push(numbersLesson);

    const mathLessonMap = new Map([['numbers', numbersLesson]]);
    for (const item of math.lessons) {
      const stageId = item.id === 'geometry' ? 'shapes' : 'addition';
      const l = {
        id: nextId('lesson'),
        unit_id: mathUnits.get(stageId).id,
        slug: item.id,
        title: item.title,
        description: `${item.description} ${item.detail}`,
        is_published: item.id === 'addition',
      };
      tables.lessons.push(l);
      mathLessonMap.set(item.id, l);
    }

    for (const [index, title] of mercury.titles.entries()) {
      tables.activities.push({
        id: nextId('act'),
        lesson_id: numbersLesson.id,
        slug: `mission-${index + 1}`,
        title,
        kind: 'mission',
        settings: {
          legacy_mission_index: index,
          hint: mercury.hints[index],
          question_count: mercury.questionTotals[index],
          route: 'dashboard/math/mercury/',
        },
        position: index,
        is_published: true,
      });
    }
    tables.activities.push({
      id: nextId('act'),
      lesson_id: mathLessonMap.get('addition').id,
      slug: 'practice',
      title: 'Thử thách phép cộng',
      kind: 'practice',
      settings: {
        question_count: 1,
        route: 'dashboard/math/?lesson=addition',
        left: math.quickChallenge.left,
        right: math.quickChallenge.right,
        options: math.quickChallenge.options,
      },
      position: 0,
      is_published: true,
    });

    for (const [position, topic] of english.topics.entries()) {
      const u = {
        id: nextId('unit'),
        subject_id: engSub.id,
        slug: topic.id,
        title: topic.title,
        description: topic.description,
        image_path: resolveAsset('dashboard/english', topic.image),
        position,
        is_published: true,
      };
      tables.units.push(u);
      const l = {
        id: nextId('lesson'),
        unit_id: u.id,
        slug: topic.id,
        title: topic.title,
        description: topic.description,
        is_published: true,
      };
      tables.lessons.push(l);
      for (const [actPos, [slug, title, kind]] of [
        ['learn', 'Học từ vựng', 'vocabulary'],
        ['practice', 'Luyện tập', 'practice'],
        ['quiz', 'Kiểm tra', 'quiz'],
      ].entries()) {
        tables.activities.push({
          id: nextId('act'),
          lesson_id: l.id,
          slug,
          title: `${title}: ${topic.title}`,
          kind,
          settings: { legacy_topic_id: topic.id, route: `dashboard/english/${topic.id}/`, question_count: topic.total },
          position: actPos,
          is_published: true,
        });
      }
      const { words } = await server.ssrLoadModule(`/src/dashboard/data/${topic.id}.ts`);
      for (const [wordPos, word] of words.entries()) {
        tables.vocabulary_items.push({
          id: nextId('word'),
          lesson_id: l.id,
          slug: word.id,
          word: word.en,
          meaning: word.vi,
          image_path: resolveAsset(`dashboard/english/${topic.id}`, word.image),
          example_sentence: word.example,
          position: wordPos,
          is_published: true,
        });
      }
    }

    const metrics = {
      diligent: 'lessons_completed',
      vocabulary: 'words_learned',
      'first-steps': 'lessons_completed',
      streak: 'consecutive_study_days',
      'math-star': 'math_exercises_completed',
      explorer: 'units_completed',
      'first-words': 'words_learned',
      'first-planet': 'math_units_completed',
      reading: 'words_learned',
      'streak-month': 'consecutive_study_days',
      'math-master': 'math_exercises_completed',
      adventurer: 'units_completed',
    };
    for (const badge of badges.badges) {
      tables.badge_definitions.push({
        id: nextId('badge'),
        slug: badge.id,
        title: badge.name,
        description: badge.description,
        image_path: resolveAsset('dashboard/badges', `./assets/${badge.image}.webp`),
        criteria: {
          metric: metrics[badge.id],
          target: badge.target,
          unit: badge.unit,
          featured: badge.featured === true,
        },
        is_published: true,
      });
    }

    return tables;
  } finally {
    await server.close();
  }
}

function attachDemoProgress(tables) {
  const owner = '10000000-0000-4000-8000-000000000001';
  const learner = '10000000-0000-4000-8000-000000000002';
  const now = new Date().toISOString();

  tables.learners = [{ id: learner, display_name: 'Bé An', grade: 3, timezone: 'Asia/Bangkok' }];
  tables.learner_memberships = [{ learner_id: learner, profile_id: owner, role: 'owner' }];

  const vocabItems = tables.vocabulary_items || [];
  tables.vocabulary_progress = vocabItems.slice(0, 9).map(item => ({
    learner_id: learner,
    vocabulary_item_id: item.id,
    learned_at: now,
  }));

  const mercuryMissions = (tables.activities || [])
    .filter(a => a.kind === 'mission' && a.settings?.route === 'dashboard/math/mercury/')
    .sort((a, b) => a.position - b.position);

  tables.activity_progress = mercuryMissions.slice(0, 2).map(a => ({
    learner_id: learner,
    activity_id: a.id,
    status: 'completed',
    resume_state: { completed_questions: 10 },
    started_at: now,
    updated_at: now,
    completed_at: now,
  }));

  const englishPractice = (tables.activities || []).find(a => a.kind === 'practice' && a.settings?.legacy_topic_id === 'animals');
  tables.exercise_attempts = [
    ...(mercuryMissions[0]
      ? [{ id: 'att-1', learner_id: learner, activity_id: mercuryMissions[0].id, score: 9, total_questions: 10, completed_at: now }]
      : []),
    ...(englishPractice
      ? [{ id: 'att-2', learner_id: learner, activity_id: englishPractice.id, score: 8, total_questions: 10, completed_at: now }]
      : []),
  ];
  tables.reward_events = [{ id: '1', learner_id: learner, source_key: 'demo:stars', amount: 45, created_at: now }];
  tables.learner_badges = (tables.badge_definitions || []).slice(0, 2).map(b => ({
    learner_id: learner,
    badge_id: b.id,
    claimed_at: now,
  }));
  tables.learning_goals = [
    { id: '1', learner_id: learner, metric: 'activities_completed', cadence: 'daily', target: 3 },
    { id: '2', learner_id: learner, metric: 'activities_completed', cadence: 'weekly', target: 5 },
    { id: '3', learner_id: learner, metric: 'words_learned', cadence: 'daily', target: 10 },
  ];

  return { tables, owner, learner };
}

async function loadDemoSupabaseTables(env, forceOffline) {
  if (!forceOffline && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const tables = {};
      const catalogNames = ['subjects', 'units', 'lessons', 'activities', 'vocabulary_items', 'badge_definitions'];
      for (const table of catalogNames) {
        const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${table}?select=*`, {
          headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status} on ${table}`);
        tables[table] = await response.json();
      }
      return { ...attachDemoProgress(tables), mode: 'online' };
    } catch {
      // Fall back to local catalog modules cleanly.
    }
  }
  const tables = await buildLocalCatalogTables();
  return { ...attachDemoProgress(tables), mode: 'offline' };
}

async function preparePageForScreenshot(page, isLanding, fullPage) {
  await page.evaluate(async shouldUnfixBottomNav => {
    document.querySelectorAll('img[loading="lazy"]').forEach(img => {
      img.loading = 'eager';
    });
    if (shouldUnfixBottomNav) {
      // Keep fixed mobile bottom nav at the bottom of full-page captures instead of mid-page at viewport height.
      const style = document.createElement('style');
      style.dataset.screenshotHelper = 'true';
      style.textContent = `
        @media (max-width: 767.98px) {
          body { padding-bottom: 0 !important; }
          .bottom-nav { position: sticky !important; bottom: 0 !important; }
        }
      `;
      document.head.appendChild(style);
    }
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
    }
  }, fullPage);

  if (isLanding) {
    await page.evaluate(async () => {
      const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 50));
      }
      window.scrollTo(0, 0);
    });
  }

  await page.evaluate(async () => {
    const imgs = [...document.images].filter(img => img.src && !img.complete);
    await Promise.race([
      Promise.all(
        imgs.map(
          img =>
            new Promise(resolve => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            }),
        ),
      ),
      new Promise(r => setTimeout(r, 5000)),
    ]);
  });

  await page.waitForTimeout(200);
}

function writeGalleryHtml(outDir, results) {
  const cards = results
    .map(item => {
      const statusClass = item.overflow || item.brokenImages.length || item.errors.length ? 'warn' : 'ok';
      const issues =
        [
          item.overflow ? `Overflow: ${item.scrollWidth}px > ${item.innerWidth}px` : null,
          item.brokenImages.length ? `Broken images: ${item.brokenImages.length}` : null,
          item.errors.length ? `Errors: ${item.errors.length}` : null,
        ]
          .filter(Boolean)
          .join(' · ') || 'OK';

      return `
      <article class="card ${statusClass}">
        <header>
          <h2>${item.label} <span>(${item.viewport} ${item.width}×${item.height})</span></h2>
          <p class="meta">${item.route} — <strong>${issues}</strong></p>
        </header>
        <a href="${item.file}" target="_blank" rel="noreferrer">
          <img src="${item.file}" alt="${item.label} (${item.viewport})" loading="lazy" />
        </a>
      </article>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>FutureLearn Screenshot Gallery</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #f4f7fc; color: #203052; padding: 24px; }
    h1 { margin: 0 0 16px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 20px; }
    .card { background: #fff; border: 1px solid #dce4f1; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 10px rgb(31 58 112 / 8%); }
    .card.warn { border-color: #cf4f32; }
    .card header { padding: 14px 16px; border-bottom: 1px solid #eaf0f7; }
    .card h2 { margin: 0 0 4px; font-size: 16px; }
    .card h2 span { font-weight: 400; color: #61708f; font-size: 13px; }
    .meta { margin: 0; font-size: 13px; color: #61708f; }
    .card.warn .meta strong { color: #cf4f32; }
    .card.ok .meta strong { color: #2c7a58; }
    .card img { display: block; width: 100%; height: 420px; object-fit: cover; object-position: top; background: #fffbed; }
  </style>
</head>
<body>
  <h1>FutureLearn — Ảnh chụp từng trang (${results.length} ảnh)</h1>
  <div class="grid">${cards}</div>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selectedPages = opts.pages ? ALL_PAGES.filter(p => opts.pages.includes(p.id)) : ALL_PAGES;

  if (!selectedPages.length) {
    throw new Error(`Không có trang nào khớp với --pages. Danh sách hợp lệ: ${ALL_PAGES.map(p => p.id).join(', ')}`);
  }

  const viewports = opts.viewports.map(v => {
    if (VIEWPORT_PRESETS[v]) return VIEWPORT_PRESETS[v];
    const match = /^(\d+)x(\d+)$/i.exec(v);
    if (match) return { name: v, width: Number(match[1]), height: Number(match[2]) };
    throw new Error(`Viewport không hợp lệ: ${v}. Dùng desktop, tablet, mobile hoặc WxH.`);
  });

  fs.mkdirSync(opts.outDir, { recursive: true });

  const env = loadEnv('development', ROOT);
  const demoData = await loadDemoSupabaseTables(env, opts.offline);
  const localImageMap = loadLocalImageMap();
  console.log(`Catalog mode: ${demoData.mode} (${localImageMap.size} local image mappings ready).`);

  const server = opts.baseUrl ? null : await startPreviewServer(opts.port);
  const baseUrl = opts.baseUrl || server.baseUrl;
  const playwright = loadPlaywright();
  const browser = await launchBrowser(playwright, opts.channel);

  const results = [];
  try {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        reducedMotion: 'reduce',
        deviceScaleFactor: 1,
      });

      const supabaseUrl = env.VITE_SUPABASE_URL || 'https://xpeyxxezokltetdfvuti.supabase.co';
      const { tables, owner, learner } = demoData;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const session = {
        access_token: `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: owner, exp })).toString('base64url')}.demo`,
        refresh_token: 'demo',
        expires_at: exp,
        expires_in: 3600,
        token_type: 'bearer',
        user: {
          id: owner,
          email: 'demo@futurelearn.local',
          app_metadata: {},
          user_metadata: { full_name: 'Bé An' },
          aud: 'authenticated',
          created_at: new Date().toISOString(),
        },
      };
      const storageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
      await context.addInitScript(
        ({ key, value }) => {
          localStorage.setItem(key, JSON.stringify(value));
        },
        { key: storageKey, value: session },
      );

      await context.route(`${supabaseUrl}/rest/v1/**`, async route => {
        const url = new URL(route.request().url());
        const table = url.pathname.split('/').at(-1);
        if (url.pathname.includes('/rpc/')) {
          if (table === 'ensure_default_learner') return route.fulfill({ json: learner });
          return route.fulfill({ json: null });
        }
        return route.fulfill({ json: tables[table] || [] });
      });

      if (demoData.mode === 'offline' || opts.offline) {
        await context.route(`${supabaseUrl}/storage/v1/object/public/**`, async route => {
          const url = route.request().url().split('?')[0];
          const localFile = localImageMap.get(url);
          if (localFile && fs.existsSync(localFile)) {
            const ext = path.extname(localFile).toLowerCase();
            return route.fulfill({
              status: 200,
              contentType: MIME_TYPES[ext] || 'application/octet-stream',
              body: fs.readFileSync(localFile),
            });
          }
          return route.abort();
        });
      }

      const page = await context.newPage();

      for (const item of selectedPages) {
        const errors = [];
        const onPageError = err => errors.push(`pageerror: ${err.message}`);
        const onConsole = msg => {
          if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
        };
        page.on('pageerror', onPageError);
        page.on('console', onConsole);

        const targetUrl = `${baseUrl}${item.path}`;
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });

        if (item.id === 'landing') {
          await page.locator('.site-header').waitFor({ timeout: 20000 });
        } else {
          await page.locator('.app-header, .remote-state').first().waitFor({ timeout: 20000 });
          await page.locator('.dashboard-skeleton').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
        }

        await preparePageForScreenshot(page, item.id === 'landing', opts.fullPage);

        const metrics = await page.evaluate(() => {
          const brokenImages = [...document.images]
            .filter(img => {
              if (!img.src) return false;
              const style = getComputedStyle(img);
              if (style.display === 'none' || style.visibility === 'hidden' || img.offsetParent === null) return false;
              return !img.complete || img.naturalWidth === 0;
            })
            .map(img => img.src);
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            scrollHeight: document.documentElement.scrollHeight,
            brokenImages,
          };
        });

        const fileName = `${item.id}--${vp.name}.png`;
        const filePath = path.join(opts.outDir, fileName);
        await page.screenshot({ path: filePath, fullPage: opts.fullPage });

        page.off('pageerror', onPageError);
        page.off('console', onConsole);

        const overflow = metrics.scrollWidth > metrics.innerWidth + 1;
        results.push({
          id: item.id,
          label: item.label,
          route: item.path,
          viewport: vp.name,
          width: vp.width,
          height: vp.height,
          file: fileName,
          scrollWidth: metrics.scrollWidth,
          innerWidth: metrics.innerWidth,
          scrollHeight: metrics.scrollHeight,
          overflow,
          brokenImages: metrics.brokenImages,
          errors,
        });

        const status = overflow || metrics.brokenImages.length || errors.length ? 'WARN' : 'OK';
        console.log(
          `[${status}] ${fileName} (${metrics.scrollWidth}x${metrics.scrollHeight}px` +
            `${overflow ? `, OVERFLOW>${metrics.innerWidth}` : ''}` +
            `${metrics.brokenImages.length ? `, brokenImg=${metrics.brokenImages.length}` : ''}` +
            `${errors.length ? `, errors=${errors.length}` : ''})`,
        );
      }

      await context.close();
    }
  } finally {
    await browser.close();
    if (server) await server.stop();
  }

  fs.writeFileSync(path.join(opts.outDir, 'report.json'), JSON.stringify(results, null, 2), 'utf8');
  writeGalleryHtml(opts.outDir, results);
  console.log(`\nSaved ${results.length} screenshots to ${opts.outDir}`);
  console.log(`Gallery: ${path.join(opts.outDir, 'index.html')}`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
