import { test as plain } from '@playwright/test';
import { expect, readyStage, test, withoutWebGL } from '../browser/test';

type Page = Parameters<typeof readyStage>[0];

const widthOf = (page: Page) => page.viewportSize()?.width ?? 0;
const isPhone = (page: Page) => widthOf(page) < 721;

async function save(page: Page, name: string, fullPage = false) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `pictures/${widthOf(page)}-${name}.png`, fullPage });
}

/** The walls are up and the camera has stopped. */
async function settle(page: Page) {
  await expect(readyStage(page)).toBeVisible();
  await expect(page.locator('input[type="range"]')).toHaveValue('100');
  await page.waitForTimeout(2500);
}

/** Every map shows its shapes, and every pin stands on it, clear of the map's edge. */
async function checkMaps(page: Page) {
  const maps = await page.locator('[data-map]').evaluateAll((sections) =>
    sections.map((section) => {
      const box = section.getBoundingClientRect();
      const pins = [...section.querySelectorAll<HTMLElement>('.pin')];
      return {
        status: section.getAttribute('data-map'),
        size: [box.width, box.height],
        canvases: [...section.querySelectorAll('canvas')].map((c) => [c.width, c.height]),
        lost: pins
          .filter((pin) => {
            const { left, right, top, bottom } = pin.getBoundingClientRect();
            const inside =
              left > box.left && right < box.right && top > box.top && bottom < box.bottom;
            return !inside || getComputedStyle(pin).visibility !== 'visible';
          })
          .map((pin) => `${pin.textContent} ${pin.getAttribute('style')}`),
      };
    }),
  );
  expect(maps.filter(({ lost }) => lost.length > 0)).toEqual([]);
}

/** Pictures and maps further down are drawn only when they come near the screen. */
async function saveWholePage(page: Page, name: string) {
  const step = (page.viewportSize()?.height ?? 800) / 2;
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  await expect(page.locator('[data-map="loading"]')).toHaveCount(0);
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < (await height()); y += step) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(400);
  }
  await expect(page.locator('[data-picture]:not([data-picture="drawn"])')).toHaveCount(0);
  await expect(page.locator('[data-map="loading"]')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  await checkMaps(page);
  await save(page, name, true);
}

test('landing', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await save(page, 'landing');
  await saveWholePage(page, 'landing-whole');
});

for (const [name, address] of Object.entries({
  'both-cities': '/homes',
  'hong-kong': '/homes/hong-kong',
  vancouver: '/homes/vancouver',
})) {
  test(`results: ${name}`, async ({ page }) => {
    await page.goto(address);
    if (!isPhone(page)) await expect(page.locator('[data-map="drawn"]').first()).toBeVisible();
    await page.waitForTimeout(1000);
    await save(page, `results-${name}`);
    if (!isPhone(page)) return;
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(page.locator('[data-map="drawn"]').first()).toBeVisible();
    await page.waitForTimeout(1000);
    await save(page, `results-${name}-map`);
  });
}

test('results as models', async ({ page }) => {
  await page.goto('/homes/vancouver?view=models');
  // A full-page capture disturbs the window's size, and the results map starts again when that
  // happens. A window as tall as the page shows the same thing without it.
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: widthOf(page), height });
  await expect(page.locator('[data-picture]:not([data-picture="drawn"])')).toHaveCount(0);
  await expect(page.locator('[data-map="loading"]')).toHaveCount(0);
  await page.waitForTimeout(800);
  await checkMaps(page);
  await save(page, 'results-models-whole');
  await checkMaps(page);
});

for (const home of ['slipway-court', 'blue-heron-row']) {
  test(`home: ${home}`, async ({ page }) => {
    await page.goto(`/homes/${home}`);
    await settle(page);
    await save(page, `home-${home}`);
    await saveWholePage(page, `home-${home}-whole`);
  });
}

test('viewer: plan, half raised, model', async ({ page }) => {
  await page.goto('/homes/ropewalk-lofts/plan');
  await settle(page);
  await save(page, 'viewer-3-model');
  for (const [name, percent] of [
    ['viewer-2-half', '50'],
    ['viewer-1-plan', '0'],
  ] as const) {
    await page.getByRole('slider').fill(percent);
    await page.waitForTimeout(1500);
    await save(page, name);
  }
});

for (const [home, room] of [
  ['slipway-court', 'main-bedroom'],
  ['floatplane-place', 'living-and-dining'],
]) {
  for (const time of ['day', 'evening']) {
    test(`room: ${home}, ${time}`, async ({ page }) => {
      await page.goto(`/homes/${home}/plan?room=${room}${time === 'day' ? '' : '&time=evening'}`);
      await expect(readyStage(page)).toBeVisible();
      await expect(page.getByRole('application', { name: /^Inside/ })).toBeVisible();
      await page.waitForTimeout(3500);
      await save(page, `room-${home}-${time}`);
    });
  }
}

/** Floors that meet, front doors, and furniture near doors. */
for (const [home, floor] of [
  ['driftwood-tower', ''],
  ['ropewalk-lofts', 'Loft'],
  ['ropewalk-lofts', 'Main floor'],
  ['tramline-mansion', ''],
  ['lotus-pond-house', ''],
  ['plum-tree-house', ''],
  ['clocktower-court', ''],
  ['floatplane-place', ''],
  ['blue-heron-row', 'Main floor'],
] as const) {
  const name = `${home}${floor && `-${floor.toLowerCase().replace(' ', '-')}`}`;
  test(`plan and model: ${name}`, async ({ page }) => {
    await page.goto(`/homes/${home}/plan`);
    await settle(page);
    if (floor) await page.getByRole('button', { name: floor, exact: true }).click();
    await page.waitForTimeout(1500);
    await save(page, `check-${name}-model`);
    await page.getByRole('slider').fill('0');
    await page.waitForTimeout(1500);
    await save(page, `check-${name}-plan`);
  });
}

for (const [home, room] of [
  ['driftwood-tower', 'kitchen'],
  ['ropewalk-lofts', 'loft-bedroom'],
  ['tramline-mansion', 'bathroom'],
  ['lotus-pond-house', 'kitchen'],
  ['plum-tree-house', 'kitchen-and-dining'],
]) {
  test(`inside: ${home}, ${room}`, async ({ page }) => {
    await page.goto(`/homes/${home}/plan?room=${room}`);
    await expect(readyStage(page)).toBeVisible();
    await expect(page.getByRole('application', { name: /^Inside/ })).toBeVisible();
    await page.waitForTimeout(3500);
    await save(page, `check-inside-${home}-${room}`);
  });
}

test('focus rings in the evening', async ({ page }) => {
  await page.goto('/homes/slipway-court/plan?time=evening');
  await settle(page);
  await page.keyboard.press('Tab');
  await page.getByRole('link', { name: 'Close' }).focus();
  await save(page, 'focus-evening-close');
  await page.getByRole('application').focus();
  await save(page, 'focus-evening-model');
  await page.getByRole('button', { name: 'Plan', exact: true }).focus();
  await save(page, 'focus-evening-lever');
  await readyStage(page)
    .getByRole('button', { name: /^Living room/ })
    .focus();
  await save(page, 'focus-evening-label');
  await page.goto('/homes/slipway-court/plan?room=living-room&time=evening');
  await expect(page.getByRole('application', { name: /^Inside/ })).toBeVisible();
  await page.waitForTimeout(3500);
  await page.keyboard.press('Tab');
  await page.getByRole('link', { name: 'Close' }).focus();
  await save(page, 'focus-evening-room-close');
  await page.getByRole('application').focus();
  await save(page, 'focus-evening-room');
});

test('a page that failed', async ({ page }) => {
  await page.route(/\/assets\/Results-.*\.js$/, (route) => route.abort());
  await page.goto('/homes');
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await save(page, 'error');
});

test('phone menu', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.goto('/homes/hong-kong');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(600);
  await save(page, 'menu');
});

test('not found', async ({ page }) => {
  await page.goto('/nowhere');
  await page.waitForTimeout(500);
  await save(page, 'not-found');
});

test('without WebGL', async ({ page }) => {
  await withoutWebGL(page);
  for (const [name, address] of [
    ['landing', '/'],
    ['home', '/homes/blue-heron-row'],
    ['viewer', '/homes/blue-heron-row/plan'],
  ]) {
    await page.goto(address ?? '/');
    await expect(page.locator('[data-stage="unavailable"]')).toBeVisible();
    await page.waitForTimeout(800);
    await save(page, `no-webgl-${name}`);
  }
});

// This one talks to the real map service, so whatever happens there is not a failure here.
plain('live map with real tiles', async ({ page }) => {
  const map = page.locator('[data-map]').first();
  let status: string | null = 'none';
  try {
    // Software 3D is slower than the site's patience, but tiles stay in the cache between tries.
    for (let attempt = 1; attempt <= 5 && status !== 'live'; attempt++) {
      await page.goto('/homes/hong-kong', { timeout: 15_000 });
      if (isPhone(page)) await page.getByRole('button', { name: 'Map', exact: true }).click();
      await page
        .locator('[data-map="live"], [data-map="drawn"]')
        .first()
        .waitFor({ timeout: 10_000 });
      status = await map.getAttribute('data-map');
    }
    await page.waitForTimeout(1500);
    await save(page, `live-map-got-${status}`);
  } catch (error) {
    console.log('No picture of the live map:', error);
  }
  console.log(`Live map at ${widthOf(page)}: ${status}`);
});
