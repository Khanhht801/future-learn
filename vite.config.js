import { defineConfig } from 'vite';
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { dashboardLoading } from './build/dashboard-loading.js';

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
      input: ['index.html', ...readdirSync('dashboard', { recursive: true })
        .filter(path => path.endsWith('index.html'))
        .map(path => `dashboard/${path.replaceAll('\\', '/')}`)],
    },
  },
  plugins: [dashboardLoading(), {
    name: 'copy-existing-site',
    closeBundle() {
      mkdirSync('dist', { recursive: true });
      for (const path of ['public-home', 'logo.png', 'favicon.png', 'CNAME']) {
        cpSync(path, `dist/${path}`, { recursive: true });
      }
      // Vite owns dashboard HTML and scripts; copy only the original visual assets.
      cpSync('dashboard', 'dist/dashboard', {
        recursive: true,
        filter: path => !/\.(?:html|js)$/.test(path),
      });
    },
  }],
});
