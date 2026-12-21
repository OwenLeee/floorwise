import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, readyStage, test, withoutWebGL } from './test';

const check = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.html).join(' | ')}`),
  ).toEqual([]);
};

const pages = {
  landing: '/',
  results: '/homes',
  'one city': '/homes/vancouver?view=models',
  'empty result': '/homes/hong-kong?beds=3&max=12000',
  home: '/homes/slipway-court',
  viewer: '/homes/blue-heron-row/plan',
  'viewer in a room, evening': '/homes/slipway-court/plan?room=living-room&time=evening',
  'not found': '/nowhere',
};
for (const [name, address] of Object.entries(pages)) {
  test(`${name} has no accessibility faults that axe can find`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    if (await page.locator('[data-stage]').count()) await expect(readyStage(page)).toBeVisible();
    await check(page);
  });
}

test('the page without 3D has no faults either', async ({ page }) => {
  await withoutWebGL(page);
  await page.goto('/homes/blue-heron-row/plan');
  await expect(page.locator('[data-stage="unavailable"]')).toBeVisible();
  await check(page);
});

test('the open phone menu has no faults', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 721, 'phones only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await check(page);
});

test('focus moves to the new page after following a link', async ({ page }) => {
  await page.goto('/homes');
  await page.locator('a[data-home="slipway-court"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Slipway Court' })).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
});

test('the focus ring stands out in the evening', async ({ page }) => {
  await page.goto('/homes/slipway-court/plan?time=evening');
  await expect(readyStage(page)).toBeVisible();
  const faint = await page.evaluate(() => {
    const paper = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    /** How light any CSS colour is, by the WCAG formula. */
    const lightness = (colour: string) => {
      if (!paper) return 0;
      paper.fillStyle = colour;
      paper.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...paper.getImageData(0, 0, 1, 1).data].map((value) => {
        const share = value / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const box = document.querySelector('[data-stage]');
    if (!box) return ['no stage'];
    const ground = lightness(getComputedStyle(box).backgroundColor);
    const weak: string[] = [];
    for (const control of box.querySelectorAll<HTMLElement>('a, button, input')) {
      control.focus({ focusVisible: true } as FocusOptions);
      if (document.activeElement !== control) continue;
      const { outlineColor, outlineStyle } = getComputedStyle(control);
      const ring = lightness(outlineColor);
      const contrast = (Math.max(ring, ground) + 0.05) / (Math.min(ring, ground) + 0.05);
      if (outlineStyle === 'none' || contrast < 3) {
        weak.push(`${control.textContent || control.ariaLabel}: ${contrast.toFixed(2)}`);
      }
    }
    return weak;
  });
  expect(faint).toEqual([]);
  // The model has its own ring, in both colours.
  await page.getByRole('link', { name: 'Close' }).focus();
  await page.getByRole('application').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-stage] > .picture-ring')).toBeVisible();
});

test('the footer leads to the notices of other people’s work', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Third-party notices' });
  // Safari styles plain text with a style sheet of its own, which the policy refuses, so ask for
  // the file without opening it.
  const file = await page.request.get((await link.getAttribute('href')) ?? '');
  expect(file.headers()['content-type']).toContain('text/plain');
  expect(await file.text()).toContain('Open Database License');
});

test('nothing is wider than the screen', async ({ page }) => {
  for (const address of Object.values(pages)) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    const spill = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(spill, address).toBeLessThanOrEqual(0);
  }
});
