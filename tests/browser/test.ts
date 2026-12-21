import { test as base, expect, type Page } from '@playwright/test';

const TILES = 'https://tiles.openfreemap.org';

/** What the map service does during a test. No test talks to the real one. */
export async function serveTiles(page: Page, answer: 'fail' | 'never' | 'work'): Promise<void> {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route(`${TILES}/**`, async (route) => {
    if (answer === 'fail') return route.abort();
    if (answer === 'never') return;
    const headers = { 'access-control-allow-origin': '*' };
    if (new URL(route.request().url()).pathname === '/planet') {
      return route.fulfill({
        headers,
        json: {
          tilejson: '3.0.0',
          tiles: [`${TILES}/test/{z}/{x}/{y}.pbf`],
          minzoom: 0,
          maxzoom: 14,
        },
      });
    }
    return route.fulfill({ headers, status: 200, contentType: 'application/x-protobuf', body: '' });
  });
}

/** A browser with no 3D at all. */
export const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      if (String(args[0]).startsWith('webgl')) return null;
      return Reflect.apply(original, this, args);
    } as typeof original;
  });

/**
 * Every test also fails if the page breaks its own security policy, throws an error, or asks any
 * other server for anything.
 */
export const test = base.extend<{ watch: undefined }>({
  watch: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
      page.on('console', (message) => {
        if (/content.security.policy/i.test(message.text())) problems.push(message.text());
      });
      page.on('request', (request) => {
        const { protocol, origin } = new URL(request.url());
        if (protocol.startsWith('http') && origin !== baseURL && origin !== TILES) {
          problems.push(`request to ${origin}`);
        }
      });
      await serveTiles(page, 'fail');
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export const stage = (page: Page) => page.locator('[data-stage]');
export const readyStage = (page: Page) => page.locator('[data-stage="ready"]');
export { expect };
