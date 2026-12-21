import { expect, readyStage, test } from './test';

test('gives the facts and says the home is fictional', async ({ page }) => {
  await page.goto('/homes/slipway-court');
  await expect(page).toHaveTitle('Slipway Court, Aberdeen | Floorwise');
  const facts = page.getByRole('region', { name: 'Facts and rooms' });
  await expect(facts).toContainText('HK$18,800');
  await expect(facts).toContainText('Fictional home.');
  await expect(facts).toContainText('481 ft² (44.6 m²)');
  await expect(facts).toContainText('Fishing boats in the typhoon shelter, facing south');
});

test('steps into a room and back out', async ({ page }) => {
  await page.goto('/homes/slipway-court');
  await expect(readyStage(page)).toBeVisible();
  const list = page.getByRole('region', { name: 'Facts and rooms' });
  const room = list.getByRole('button', { name: /^Main bedroom/ });
  await room.click();
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('application', { name: /^Inside the main bedroom/ }),
  ).toBeInViewport();
  await page.getByRole('button', { name: 'Step back out' }).click();
  await expect(page.getByRole('application', { name: /^Model of the home/ })).toBeVisible();
  await expect(room).toHaveAttribute('aria-pressed', 'false');
});

test('steps in through the name on the model', async ({ page }) => {
  await page.goto('/homes/slipway-court');
  await expect(readyStage(page)).toBeVisible();
  await expect(page.getByRole('slider')).toHaveValue('100');
  await readyStage(page)
    .getByRole('button', { name: /^Living room/ })
    .click();
  await expect(page.getByRole('application', { name: /^Inside the living room/ })).toBeVisible();
});

test('opens the room and time of day full screen', async ({ page }) => {
  await page.goto('/homes/blue-heron-row');
  await expect(readyStage(page)).toBeVisible();
  await page.getByRole('button', { name: 'Evening' }).click();
  await page
    .getByRole('region', { name: 'Facts and rooms' })
    .getByRole('button', { name: /^Main bedroom/ })
    .click();
  await page.getByRole('link', { name: 'Open full screen' }).click();
  await expect(page).toHaveURL('/homes/blue-heron-row/plan?room=main-bedroom&time=evening');
});

test('viewer: opens a shared address in the right room', async ({ page }) => {
  await page.goto('/homes/ropewalk-lofts/plan?room=loft-bedroom&time=evening');
  await expect(readyStage(page)).toBeVisible();
  await expect(page.getByRole('application', { name: /^Inside the loft bedroom/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Evening' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Main floor' }).click();
  await expect(page).toHaveURL('/homes/ropewalk-lofts/plan?time=evening');
  await expect(page.getByRole('application', { name: /^Model of the home/ })).toBeVisible();
});

test('viewer: both switches and the chosen room fit on the screen', async ({ page }) => {
  await page.goto('/homes/blue-heron-row/plan?room=bathroom');
  await expect(readyStage(page)).toBeVisible();
  for (const name of ['Day', 'Evening', 'Main floor', 'Upper floor']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  const chosen = page.getByRole('button', { name: /^Bathroom/, pressed: true });
  await expect(chosen).toBeInViewport({ ratio: 1 });
});

test('viewer: Escape steps out first and closes second', async ({ page }) => {
  await page.goto('/homes/slipway-court/plan?room=kitchen');
  await expect(readyStage(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/homes/slipway-court/plan');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/homes/slipway-court');
});

test('viewer: closing goes back, and does not leave the viewer behind', async ({ page }) => {
  await page.goto('/homes/hong-kong');
  await page.locator('a[data-home="slipway-court"]').click();
  await page.getByRole('link', { name: 'Open full screen' }).click();
  await expect(page).toHaveURL('/homes/slipway-court/plan');
  await page.getByRole('button', { name: 'Evening' }).click();
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL('/homes/slipway-court');
  await page.goBack();
  await expect(page).toHaveURL('/homes/hong-kong');

  // Opened from anywhere else, closing leads to the home and takes the viewer's place.
  await page.goto('/homes/slipway-court/plan');
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL('/homes/slipway-court');
  await page.goBack();
  await expect(page).toHaveURL('/homes/hong-kong');
});

test('viewer: closing a room picture goes back to the home', async ({ page }) => {
  await page.goto('/homes/hong-kong');
  await page.locator('a[data-home="slipway-court"]').click();
  await page
    .getByRole('region', { name: 'Pictures of the rooms' })
    .getByRole('link')
    .first()
    .click();
  await expect(page).toHaveURL(/\/homes\/slipway-court\/plan\?room=/);
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL('/homes/slipway-court');
  await page.goBack();
  await expect(page).toHaveURL('/homes/hong-kong');

  // From the front page there is no home to go back to, so closing leads there.
  await page.goto('/');
  await page.getByRole('region', { name: 'Three rooms' }).getByRole('link').first().click();
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL('/homes/slipway-court');
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('viewer: a second Escape while it closes does not leave the home', async ({ page }) => {
  await page.goto('/homes/hong-kong');
  await page.locator('a[data-home="slipway-court"]').click();
  await page.getByRole('link', { name: 'Open full screen' }).click();
  await expect(page.getByRole('link', { name: 'Close' })).toBeVisible();
  // After a reload, the page of the home has to load again, and the viewer waits for it.
  let send = () => {};
  const sent = new Promise<void>((resolve) => {
    send = resolve;
  });
  await page.route(/\/assets\/HomeDetail-.*\.js$/, async (route) => {
    await sent;
    await route.continue();
  });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Close' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/homes/slipway-court');
  await page.keyboard.press('Escape');
  // Time for the address to change once more, if it is going to.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL('/homes/slipway-court');
  send();
  await expect(page.getByRole('region', { name: 'Facts and rooms' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/homes/hong-kong');
});

test('says which end the lever is at', async ({ page }) => {
  await page.goto('/homes/slipway-court/plan');
  await expect(readyStage(page)).toBeVisible();
  const [plan, model] = ['Plan', 'Model'].map((name) =>
    page.getByRole('button', { name, exact: true }),
  );
  if (!plan || !model) return;
  await expect(model).toHaveAttribute('aria-pressed', 'true');
  await expect(plan).toHaveAttribute('aria-pressed', 'false');
  await plan.click();
  await expect(plan).toHaveAttribute('aria-pressed', 'true');
  await expect(model).toHaveAttribute('aria-pressed', 'false');
});

test.describe('in a still picture', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('viewer: the left arrow looks left, which is a drag to the right', async ({ page }) => {
    // Playwright's own screenshots add a style that the site's policy refuses in WebKit, so read the
    // canvas instead. It has to keep its last picture for that.
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        options?: object,
      ) {
        return Reflect.apply(original, this, [type, { ...options, preserveDrawingBuffer: true }]);
      } as typeof original;
    });
    const picture = async (move: () => Promise<void>) => {
      await page.goto('/homes/slipway-court/plan?room=living-room');
      await expect(readyStage(page)).toBeVisible();
      const canvas = page.getByRole('application', { name: /^Inside the living room/ });
      await expect(canvas).toBeVisible();
      await move();
      return canvas.evaluate(async (element) => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        return (element as HTMLCanvasElement).toDataURL();
      });
    };
    const start = await picture(async () => {});
    const byKey = await picture(async () => {
      await page.getByRole('application').focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
    });
    const byDrag = await picture(async () => {
      const middle = (page.viewportSize()?.width ?? 0) / 2 - 150;
      await page.mouse.move(middle, 300);
      await page.mouse.down();
      await page.mouse.move(middle + 4 * 24, 300);
      await page.mouse.up();
      await page.mouse.move(1, 1);
    });
    expect(start.length).toBeGreaterThan(10_000);
    expect(byKey === start, 'the key turned the view').toBe(false);
    expect(byKey === byDrag, 'the same view as after the drag').toBe(true);
  });
});

test('viewer: turns with the arrow keys and shows measurements', async ({ page }) => {
  await page.goto('/homes/slipway-court/plan');
  await expect(readyStage(page)).toBeVisible();
  await expect(page.getByRole('slider')).toHaveValue('100');
  const label = readyStage(page).getByRole('button', { name: /^Living room/ });
  await expect(label).toBeVisible();
  const before = await label.boundingBox();
  await page.getByRole('application', { name: /^Model of the home/ }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await label.boundingBox())?.x).not.toBe(before?.x);
  await page.getByLabel('Measurements').check();
  await expect(readyStage(page).getByText('7.2 m', { exact: true })).toBeVisible();
});
