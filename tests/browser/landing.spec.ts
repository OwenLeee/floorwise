import { expect, readyStage, test } from './test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('says what the site is and raises the first home', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Twelve homes you can stand inside',
  );
  await expect(page.getByText('Walk through the floor plan before you visit.')).toBeVisible();
  await expect(readyStage(page)).toBeVisible();
  await expect(page.getByRole('slider')).toHaveValue('100');
});

test('lowers and raises the walls with a pointer and with keys', async ({ page }) => {
  await expect(readyStage(page)).toBeVisible();
  const lever = page.getByRole('slider', { name: 'Raise the walls from plan to model' });
  await expect(lever).toHaveValue('100');
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(lever).toHaveValue('0');
  await expect(lever).toHaveAttribute('aria-valuetext', 'Plan');
  await lever.focus();
  await page.keyboard.press('End');
  await expect(lever).toHaveValue('100');
});

test('shows another home', async ({ page }) => {
  await expect(readyStage(page)).toBeVisible();
  const ground = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue('--ground'));
  const before = await ground();
  await page.getByRole('button', { name: 'Sawmill Point, Vancouver' }).click();
  const link = page.getByRole('link', { name: 'Sawmill Point, Vancouver' });
  await expect(link).toBeVisible();
  expect(await ground()).not.toBe(before);
  await link.click();
  await expect(page).toHaveURL('/homes/sawmill-point');
});

test('lists all twelve plans at one scale', async ({ page }) => {
  const lineup = page.locator('section', { hasText: 'Two cities, one scale' });
  await expect(lineup.locator('svg[data-plan]')).toHaveCount(12);
  const scales = await lineup.locator('svg[data-plan]').evaluateAll((plans) =>
    plans.map((plan) => {
      const metres = Number(getComputedStyle(plan).getPropertyValue('--plan-w'));
      return plan.getBoundingClientRect().width / metres;
    }),
  );
  for (const scale of scales) expect(scale).toBeCloseTo(scales[0] ?? 0, 1);
});

test('draws its room pictures and opens the same room', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Living room, Clocktower Court, evening' });
  await link.scrollIntoViewIfNeeded();
  await expect(link.locator('[data-picture="drawn"]')).toBeVisible();
  await link.click();
  await expect(page).toHaveURL('/homes/clocktower-court/plan?room=living-room&time=evening');
});

test('goes to the part about the demo, from here and from another page', async ({ page }) => {
  const isPhone = (page.viewportSize()?.width ?? 0) < 721;
  const openAbout = async () => {
    if (isPhone) await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'About this demo' }).filter({ visible: true }).click();
  };
  const heading = page.getByRole('heading', { name: 'One plan file, drawn twice' });
  await openAbout();
  await expect(heading).toBeInViewport();
  await page.goto('/homes');
  await openAbout();
  await expect(heading).toBeInViewport();
});

test('opens and closes the menu on a phone', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 721, 'phones only');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('navigation', { name: 'Menu' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Menu' }).click();
  await menu.getByRole('link', { name: /^Vancouver/ }).click();
  await expect(page).toHaveURL('/homes/vancouver');
  await expect(menu).toBeHidden();
});
