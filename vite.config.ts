import { existsSync } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';
import missingAsset from './api/missing-asset.ts';
import { thirdPartyNotices } from './scripts/third-party-notices.ts';
import hosting from './vercel.json' with { type: 'json' };

/** `npm run preview` answers with the headers that Vercel will send, and its answer for a missing asset. */
const hostingHeaders: Plugin = {
  name: 'hosting-headers',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      for (const { source, headers } of hosting.headers) {
        if (!new RegExp(`^${source}$`).test(pathname)) continue;
        for (const { key, value } of headers) {
          // The local server has no https, and Safari would refuse every file if told to use it.
          const local = value.replace('; upgrade-insecure-requests', '');
          if (key !== 'Strict-Transport-Security') response.setHeader(key, local);
        }
      }
      next();
    });
    server.middlewares.use(async (request, response, next) => {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      if (!pathname.startsWith('/assets/') || existsSync(`dist${pathname}`)) return next();
      const answer = missingAsset.fetch();
      response.statusCode = answer.status;
      response.setHeaders(answer.headers);
      response.end(await answer.text());
    });
  },
};

/** An unknown address gets the site's own "not found" page, with a real 404 status. */
const notFoundPage: Plugin = {
  name: 'not-found-page',
  apply: 'build',
  async closeBundle() {
    await copyFile('dist/index.html', 'dist/404.html');
  },
};

/** The licences of everything the site sends to a visitor. The footer links to them. */
const notices: Plugin = {
  name: 'third-party-notices',
  configureServer(server) {
    server.middlewares.use('/third-party-notices.txt', (_, response) => {
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.end(thirdPartyNotices());
    });
  },
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'third-party-notices.txt',
      source: thirdPartyNotices(),
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), hostingHeaders, notFoundPage, notices],
  build: { manifest: true, target: 'es2023', assetsInlineLimit: 1024, chunkSizeWarningLimit: 1200 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    exclude: configDefaults.exclude,
    coverage: { include: ['src/data/**', 'src/geometry/**'], provider: 'v8' },
  },
});
