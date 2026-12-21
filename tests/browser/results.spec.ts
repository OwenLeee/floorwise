import { expect, test } from './test';

const tiles = 'a[data-home]';

test('filters, sorts and keeps the choice in the address', async ({ page }) => {
  await page.goto('/homes');
  await expect(page.locator(tiles)).toHaveCount(12);
  await page.getByLabel('City').selectOption('Hong Kong');
  await expect(page).toHaveURL('/homes/hong-kong');
  await expect(page.locator(tiles)).toHaveCount(6);
  await page.getByLabel('Bedrooms').selectOption('two bedrooms');
  await page.getByLabel('Highest rent').selectOption({ label: 'up to HK$20,000' });
  await page.getByLabel('Sort by').selectOption('rent');
  await expect(page).toHaveURL('/homes/hong-kong?beds=2&max=20000&sort=rent');
  const names = await page.locator(tiles).evaluateAll((all) => all.map((a) => a.dataset.home));
  expect(names).toContain('slipway-court');
  await page.reload();
  await expect(page.locator(tiles)).toHaveCount(names.length);
  await expect(page.getByLabel('Bedrooms')).toHaveValue('2');
});

test('explains an empty result and clears it', async ({ page }) => {
  await page.goto('/homes/hong-kong?beds=3&max=12000');
  await expect(page.getByRole('heading', { name: 'No home fits that' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator(tiles)).toHaveCount(6);
  await expect(page).toHaveURL('/homes/hong-kong');
});

test('draws the homes as models', async ({ page }) => {
  await page.goto('/homes/vancouver');
  await page.getByRole('button', { name: 'Models' }).click();
  await expect(page.locator('[data-picture="drawn"]').first()).toBeVisible();
  await expect(page).toHaveURL('/homes/vancouver?view=models');
  // Each picture hangs from the middle of its tile, and no tile is wider than its column.
  const gaps = await page.locator(tiles).evaluateAll((all) =>
    all.map((tile) => {
      const middleOf = (element: Element | null | undefined) => {
        const { left = 0, right = 0 } = element?.getBoundingClientRect() ?? {};
        return (left + right) / 2;
      };
      const picture = tile.querySelector('[data-picture]');
      const column = tile.closest('section')?.querySelector('ul')?.getBoundingClientRect();
      return {
        offCentre: Math.abs(middleOf(picture) - middleOf(picture?.parentElement)),
        over: tile.getBoundingClientRect().right - (column?.right ?? 0),
      };
    }),
  );
  expect(gaps).toHaveLength(6);
  for (const { offCentre, over } of gaps) {
    expect(offCentre).toBeLessThan(1);
    expect(over).toBeLessThan(1);
  }
});

test('links pins with the list', async ({ page }) => {
  await page.goto('/homes/hong-kong');
  const isPhone = (page.viewportSize()?.width ?? 0) < 721;
  if (isPhone) await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page.locator('[data-map="drawn"]')).toBeVisible();
  const pin = page.getByRole('button', { name: '21.8k: Riverbend Court, HK$21,800 a month' });
  await pin.click();
  await expect(pin).toHaveAttribute('data-selected', 'true');
  if (isPhone) {
    await page.getByRole('link', { name: /Riverbend Court/ }).click();
    await expect(page).toHaveURL('/homes/riverbend-court');
  } else {
    await expect(page.locator('[data-home="riverbend-court"]')).toBeInViewport();
  }
});

test('goes back to the same results', async ({ page }) => {
  await page.goto('/homes/vancouver?beds=1');
  await page.locator(tiles).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/homes/vancouver?beds=1');
  await expect(page.getByLabel('Bedrooms')).toHaveValue('1');
});

test('has a page for addresses that do not exist', async ({ page }) => {
  for (const address of [
    '/homes/no-such-home',
    '/homes/no-such-home/plan',
    '/homes/constructor',
    '/homes/__proto__',
    '/nowhere',
  ]) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No home at this address');
  }
  await page.getByRole('link', { name: 'See all homes' }).click();
  await expect(page).toHaveURL('/homes');
});
