/**
 * Measures how smoothly the plan viewer moves, on this computer's own graphics card.
 * Run `npm run build` first. This is not part of CI, where there is no graphics card.
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const PORT = 4318;
const screens = [
  { name: 'Desktop 1280 at 2x', width: 1280, height: 800, deviceScaleFactor: 2, slowdown: 1 },
  { name: 'Phone 390 at 3x', width: 390, height: 844, deviceScaleFactor: 3, slowdown: 1 },
  {
    name: 'Phone 390 at 3x, processor 4x slower',
    width: 390,
    height: 844,
    deviceScaleFactor: 3,
    slowdown: 4,
  },
];
const rooms = [
  ['clocktower-court', 'living-room'],
  ['slipway-court', 'main-bedroom'],
  ['floatplane-place', 'living-and-dining'],
  ['blue-heron-row', 'living-room'],
];

const server = await preview({ preview: { port: PORT, strictPort: true } });
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--ignore-gpu-blocklist', '--use-angle=metal'],
});

/** Drags across the model for two seconds and counts the frames that were painted. */
async function dragAndCount(page) {
  const box = await page.locator('[data-stage] canvas').boundingBox();
  const y = box.y + box.height / 2;
  const left = box.x + box.width * 0.2;
  const right = box.x + box.width * 0.8;
  return page.evaluate(
    async ({ left, right, y }) => {
      const canvas = document.querySelector('[data-stage] canvas');
      const send = (type, x) =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            clientX: x,
            clientY: y,
            bubbles: true,
            buttons: 1,
          }),
        );
      canvas.setPointerCapture = () => {};
      const times = [];
      send('pointerdown', left);
      let last = performance.now();
      const start = last;
      while (last - start < 2000) {
        const swing = 0.5 - 0.5 * Math.cos((last - start) / 320);
        send('pointermove', left + (right - left) * swing);
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        times.push(now - last);
        last = now;
      }
      send('pointerup', left);
      times.sort((a, b) => a - b);
      return {
        fps: Math.round((1000 * times.length) / (last - start)),
        slowest: Math.round(times[Math.floor(times.length * 0.95)]),
      };
    },
    { left, right, y },
  );
}

for (const { name, slowdown, width, height, deviceScaleFactor } of screens) {
  console.log(`\n${name}`);
  for (const [home, room] of rooms) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor });
    const page = await context.newPage();
    await page.goto(`http://localhost:${PORT}/homes/${home}/plan?room=${room}`);
    await page.locator('[data-stage="ready"]').waitFor();
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    await page.waitForTimeout(1200);
    const inside = await dragAndCount(page);
    const evening = await page.evaluate(async () => {
      const button = [...document.querySelectorAll('button')].find(
        (b) => b.textContent === 'Evening',
      );
      const start = performance.now();
      button.click();
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - start);
    });
    await page.getByRole('button', { name: 'Step back out' }).click();
    await page.waitForTimeout(1500);
    const outside = await dragAndCount(page);
    console.log(
      `  ${home.padEnd(18)} inside ${inside.fps} fps (95% under ${inside.slowest} ms), from above ${outside.fps} fps (${outside.slowest} ms), evening in ${evening} ms`,
    );
    await context.close();
  }
}
await browser.close();
await server.close();
