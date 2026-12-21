import { copyFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

/** An unknown address gets the site's own "not found" page, with a real 404 status. */
const notFoundPage: Plugin = {
  name: 'not-found-page',
  apply: 'build',
  async closeBundle() {
    await copyFile('dist/index.html', 'dist/404.html');
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), notFoundPage],
  build: { manifest: true, target: 'es2023', assetsInlineLimit: 1024, chunkSizeWarningLimit: 1200 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    exclude: configDefaults.exclude,
    coverage: { include: ['src/data/**', 'src/geometry/**'], provider: 'v8' },
  },
});
