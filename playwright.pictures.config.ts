import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Saves pictures of the main screens for people to look at. CI keeps them for a week. */
export default defineConfig({
  ...base,
  testDir: 'tests/pictures',
  outputDir: 'test-results/pictures-run',
  timeout: 120_000,
  reporter: 'list',
  projects: (base.projects ?? []).filter(({ name }) => name?.startsWith('chromium')),
});
