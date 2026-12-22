import type { Page } from '@playwright/test';
import { expect, readyStage, serveTiles, stage, test, withoutWebGL } from './test';

test('map: uses live tiles when they arrive', async ({ page }) => {
  await serveTiles(page, 'work');
  await page.goto('/homes/slipway-court');
  const map = page.getByRole('region', { name: 'Approximate location' });
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-map', 'live');
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
  await expect(map.getByRole('link', { name: 'OpenFreeMap' })).toBeVisible();
});

test('map: draws its own as soon as tiles fail', async ({ page }) => {
  const reason = page.waitForEvent('console', (message) => message.text().includes('drawn map'));
  await page.goto('/homes/slipway-court');
  const map = page.getByRole('region', { name: 'Approximate location' });
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-map', 'drawn');
  expect((await reason).text()).toContain('No tiles arrived');
  await expect(map.locator('canvas')).toHaveCount(1);
  await expect(map.locator('.pin')).toBeVisible();
  await expect(map.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
});

test('map: draws its own when tiles are slow', async ({ page }) => {
  await serveTiles(page, 'never');
  await page.goto('/homes/slipway-court');
  const map = page.getByRole('region', { name: 'Approximate location' });
  await expect(map).toHaveAttribute('data-map', 'loading');
  await expect(map).toHaveAttribute('data-map', 'drawn', { timeout: 12_000 });
});

test('map: a small map lets the page scroll, and a large one takes the finger', async ({
  page,
}) => {
  await page.goto('/homes/slipway-court');
  const small = page.getByRole('region', { name: 'Approximate location' });
  await small.scrollIntoViewIfNeeded();
  await expect(small).toHaveAttribute('data-map', 'drawn');
  await expect(small.locator('canvas')).toHaveCSS('touch-action', 'pan-y');

  await page.goto('/homes/hong-kong');
  if ((page.viewportSize()?.width ?? 0) < 721) {
    await page.getByRole('button', { name: 'Map', exact: true }).click();
  }
  await expect(page.locator('[data-map="drawn"] canvas')).toHaveCSS('touch-action', 'none');

  await serveTiles(page, 'work');
  await page.goto('/homes/slipway-court');
  await expect(small).toHaveAttribute('data-map', 'live');
  await expect(small.locator('.maplibregl-cooperative-gestures')).toHaveCount(1);
});

test('map: one finger scrolls the page past it', async ({ page, browserName }) => {
  const isPhone = (page.viewportSize()?.width ?? 0) < 721;
  test.skip(browserName !== 'chromium' || !isPhone, 'only Chromium can imitate a real swipe');
  const map = page.getByRole('region', { name: 'Approximate location' });
  const session = await page.context().newCDPSession(page);
  for (const [tiles, status] of [
    ['fail', 'drawn'],
    ['work', 'live'],
  ] as const) {
    await serveTiles(page, tiles);
    await page.goto('/homes/slipway-court');
    await expect(map).toHaveAttribute('data-map', status);
    await map.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const box = await map.boundingBox();
    if (!box) throw new Error('The map has no size');
    const before = await page.evaluate(() => window.scrollY);
    const x = box.x + 100;
    let y = box.y + box.height - 60;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 0; step < 20; step++) {
      y -= 12;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y }],
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect
      .poll(() => page.evaluate(() => window.scrollY), status)
      .toBeGreaterThan(before + 100);
  }
});

type Context = WebGL2RenderingContext;
declare global {
  interface Window {
    contexts: Context[];
  }
}
/** Lets a test take the graphics memory away, as a phone does when it runs short. */
const watchContexts = (page: Page) =>
  page.addInitScript(() => {
    window.contexts = [];
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      const context = Reflect.apply(original, this, args) as Context | null;
      if (context && args[0] === 'webgl2') window.contexts.push(context);
      return context;
    } as typeof original;
  });

test('3D: comes back after the browser takes the graphics memory away', async ({ page }) => {
  await watchContexts(page);
  await page.goto('/homes/slipway-court/plan');
  await expect(readyStage(page)).toBeVisible();
  const ending = await page.evaluateHandle(() => {
    const canvas = document.querySelector('[data-stage] canvas');
    const context = window.contexts.find((each) => each.canvas === canvas);
    const extension = context?.getExtension('WEBGL_lose_context');
    extension?.loseContext();
    return extension;
  });
  await expect(stage(page)).toHaveAttribute('data-stage', 'unavailable');
  await expect(stage(page).locator('svg[data-plan]')).toBeVisible();
  await ending.evaluate((extension) => extension?.restoreContext());
  await expect(readyStage(page)).toBeVisible();
  await expect(readyStage(page).getByRole('button', { name: /^Living room/ })).toBeVisible();
});

for (const [when, comesBack] of [
  ['goes away', false],
  ['goes away and comes back before the picture is ready', true],
] as const) {
  test(`3D: no picture is blank when the graphics memory ${when}`, async ({ page }) => {
    await watchContexts(page);
    // The spare canvas that makes the pictures loses its memory once, just before the first one.
    await page.addInitScript((comesBack) => {
      const original = HTMLCanvasElement.prototype.toBlob;
      let isFirst = true;
      HTMLCanvasElement.prototype.toBlob = function (this: HTMLCanvasElement, done, ...args) {
        const context = window.contexts.find((each) => each.canvas === this);
        const extension = isFirst && context?.getExtension('WEBGL_lose_context');
        isFirst = false;
        if (!extension) return original.call(this, done, ...args);
        const wait = () => new Promise((resolve) => setTimeout(resolve, 200));
        const lost = new Promise((resolve) => this.addEventListener('webglcontextlost', resolve));
        extension.loseContext();
        const slowly: BlobCallback = async (picture) => {
          await lost;
          await wait();
          extension.restoreContext();
          await wait();
          done(picture);
        };
        original.call(this, comesBack ? slowly : done, ...args);
      };
    }, comesBack);
    await page.goto('/homes/vancouver?view=models');
    const pictures = page.locator('[data-picture="drawn"] img');
    await expect.poll(() => pictures.count()).toBeGreaterThan(1);
    const colours = await pictures.evaluateAll((images) =>
      Promise.all(
        (images as HTMLImageElement[]).map(async (image) => {
          // An image that is still loading draws nothing, which would look like a blank picture.
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 40;
          const context = canvas.getContext('2d');
          context?.drawImage(image, 0, 0, 40, 40);
          const { data = [] } = context?.getImageData(0, 0, 40, 40) ?? {};
          const found = new Set<string>();
          for (let i = 0; i < data.length; i += 4) found.add([...data.slice(i, i + 4)].join());
          return found.size;
        }),
      ),
    );
    for (const count of colours) expect(count).toBeGreaterThan(20);
  });
}

test('a page whose code is gone reloads once, then says so', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  let asked = 0;
  await page.route(/\/assets\/Results-.*\.js$/, (route) => {
    asked += 1;
    return route.fulfill({ status: 404, contentType: 'text/html', body: '<!doctype html>' });
  });
  await page.getByRole('link', { name: /^Browse/ }).click();
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await expect(page).toHaveURL('/homes');
  expect(asked).toBeGreaterThan(1);

  await page.unroute(/\/assets\/Results-.*\.js$/);
  await page.getByRole('button', { name: 'Reload the page' }).click();
  await expect(page.locator('a[data-home]')).toHaveCount(12);
});

for (const [name, address] of [
  ['HomeDetail', '/homes/slipway-court'],
  ['PlanViewer', '/homes/slipway-court/plan'],
  ['NotFound', '/nowhere'],
] as const) {
  test(`the code of ${name} also gets one reload when it is gone`, async ({ page }) => {
    let loads = 0;
    page.on('request', (request) => {
      if (request.isNavigationRequest()) loads += 1;
    });
    await page.route(new RegExp(`/assets/${name}-.*\\.js$`), (route) =>
      route.fulfill({ status: 404, contentType: 'text/html', body: '<!doctype html>' }),
    );
    // The reload can come before the page has finished loading.
    await page.goto(address, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    expect(loads).toBe(2);
  });
}

test('the error page goes away when the address changes', async ({ page }) => {
  await page.goto('/');
  // After a reload the site does not try another, so the error page comes without a fresh start.
  await page.reload();
  await page.route(/\/assets\/Results-.*\.js$/, (route) => route.abort());
  await page.getByRole('link', { name: /^Browse/ }).click();
  const message = page.getByRole('heading', { name: 'Something went wrong' });
  await expect(message).toBeVisible();
  const sameDocument = await page.evaluateHandle(() => document);
  await page.goBack();
  await expect(page.getByRole('heading', { name: /^Twelve homes/ })).toBeVisible();
  await expect(message).toHaveCount(0);
  expect(await sameDocument.evaluate((old) => old === document)).toBe(true);
});

test('no WebGL: every page still gives the plans and the facts', async ({ page }) => {
  await withoutWebGL(page);
  await page.goto('/');
  await expect(stage(page)).toHaveAttribute('data-stage', 'unavailable');
  await expect(stage(page).locator('svg[data-plan]')).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);
  await expect(page.getByText('Slide the walls up')).toHaveCount(0);
  await expect(page.getByText('This browser cannot show the 3D models')).toBeVisible();

  await page.goto('/homes/hong-kong?view=models');
  await expect(page.locator('[data-picture="plan"] svg[data-plan]').first()).toBeVisible();

  await page.goto('/homes/blue-heron-row/plan');
  await expect(stage(page)).toHaveAttribute('data-stage', 'unavailable');
  await expect(page.getByText('This browser cannot show the 3D model')).toBeVisible();
  await expect(page.getByText('Second bedroom')).toBeAttached();
  await page.getByRole('button', { name: 'Main floor' }).click();
  await expect(stage(page).locator('svg[data-plan]')).toBeVisible();

  await page.goto('/homes/blue-heron-row');
  await page.getByRole('button', { name: 'Main floor' }).click();
  await expect(page.getByRole('button', { name: 'Evening' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Approximate location' })).toHaveAttribute(
    'data-map',
    'drawn',
  );
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('walls and rooms change at once, without moving', async ({ page }) => {
    await page.goto('/homes/slipway-court');
    await expect(readyStage(page)).toBeVisible();
    const lever = page.getByRole('slider');
    await expect(lever).toHaveValue('100');
    // Read in the same turn as the click plus a few frames: there is no time for an animation.
    const after = await page.evaluate(async () => {
      const buttons = [...document.querySelectorAll('button')];
      buttons.find(({ textContent }) => textContent === 'Plan')?.click();
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return document.querySelector<HTMLInputElement>('input[type="range"]')?.value;
    });
    expect(after).toBe('0');
    const moving = await page.evaluate(
      () =>
        [...document.querySelectorAll('*')].filter((element) => {
          const { transitionDuration, animationName } = getComputedStyle(element);
          return /[1-9]/.test(transitionDuration) || animationName !== 'none';
        }).length,
    );
    expect(moving).toBe(0);
  });
});

test('the preview server keeps real files for a year, and missing ones not at all', async ({
  page,
}) => {
  const html = await (await page.request.get('/')).text();
  const real = await page.request.get(/\/assets\/[^"]+\.js/.exec(html)?.[0] ?? '');
  expect(real.status()).toBe(200);
  expect(real.headers()['cache-control']).toContain('immutable');
  const missing = await page.request.get('/assets/nothing.js');
  expect(missing.status()).toBe(404);
  expect(missing.headers()['cache-control']).toBe('no-store');
  expect(missing.headers()['x-content-type-options']).toBe('nosniff');
});
