import { copyFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';
import hosting from './vercel.json' with { type: 'json' };

/** `npm run preview` answers with the headers that Vercel will send, so tests run under them. */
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

export default defineConfig({
  plugins: [react(), tailwindcss(), hostingHeaders, notFoundPage],
  build: { manifest: true, target: 'es2023', assetsInlineLimit: 1024, chunkSizeWarningLimit: 1200 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    exclude: configDefaults.exclude,
    coverage: { include: ['src/data/**', 'src/geometry/**'], provider: 'v8' },
  },
});
