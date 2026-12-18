import { defineConfig } from 'vite';
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dashboardLoading } from './build/dashboard-loading.js';

const PUBLIC_DIRS = ['about', 'programs', 'teachers', 'registration', 'testimonials', 'contact'];

function collectHtmlEntries(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .filter(path => path.endsWith('index.html'))
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`);
}

export default defineConfig({
  base: './',
  publicDir: false,
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: [
        'index.html',
        ...PUBLIC_DIRS.flatMap(collectHtmlEntries),
        ...collectHtmlEntries('dashboard'),
      ],
    },
  },
  plugins: [dashboardLoading(), {
    name: 'copy-existing-site',
    closeBundle() {
      mkdirSync('dist', { recursive: true });
      for (const path of ['public-home', 'logo.png', 'favicon.png', 'CNAME', 'sitemap.xml', 'robots.txt']) {
        if (existsSync(path)) cpSync(path, `dist/${path}`, { recursive: true });
      }
      // Vite owns dashboard HTML and scripts; copy only the original visual assets.
      cpSync('dashboard', 'dist/dashboard', {
        recursive: true,
        filter: path => !/\.(?:html|js)$/.test(path),
      });
    },
  }],
});
