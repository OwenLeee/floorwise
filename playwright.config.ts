import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 } };

const { deviceScaleFactor: _, ...chrome } = devices['Desktop Chrome'];
const { deviceScaleFactor: __, ...firefox } = devices['Desktop Firefox'];
const { deviceScaleFactor: ___, ...safari } = devices['Desktop Safari'];
// On Linux, Firefox has no WebGL without a screen. CI gives it a virtual one with xvfb-run.
const firefoxWindow = { headless: process.platform !== 'linux' };

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A test that only passes the second time is a fault, so nothing is tried twice.
  retries: 0,
  workers: 2,
  // Without a graphics card, a home takes a few seconds to draw.
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview',
    port: PORT,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...chrome,
        ...desktop,
        channel: 'chromium',
        launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
      },
    },
    {
      name: 'chromium-phone',
      use: {
        ...chrome,
        ...phone,
        isMobile: true,
        channel: 'chromium',
        launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
      },
    },
    { name: 'firefox', use: { ...firefox, ...desktop, ...firefoxWindow } },
    { name: 'firefox-phone', use: { ...firefox, ...phone, ...firefoxWindow } },
    { name: 'webkit', use: { ...safari, ...desktop } },
    { name: 'webkit-phone', use: { ...safari, ...phone, isMobile: true } },
  ],
});
