/**
 * Makes every bitmap in `public/` from the vector masters in `brand/`.
 * Run `npm run build` first: the share picture is taken from the real landing page.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const INK = '#17193b';
const PAINT = '#f57f50';
const read = (name) => readFile(`brand/${name}.svg`, 'utf8');
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--ignore-gpu-blocklist', '--use-angle=metal'],
});

/** The mark on a square. `room` is the share of the square that the mark fills. */
async function square(svg, size, { ground = 'transparent', room = 1 } = {}) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>body{margin:0;height:100vh;display:grid;place-items:center;background:${ground}}svg{width:${room * 100}%}</style>${svg}`,
  );
  const image = await page.screenshot({ omitBackground: true });
  await page.close();
  return image;
}

/** An .ico file is a short table of contents followed by ordinary PNG files. */
function toIco(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map(({ png }) => png)]);
}

const mark = await read('mark');
// At icon sizes the small drawing fills the whole square, so crop its margin away.
const small = (await read('mark-small')).replace('0 0 256 256', '12 12 232 232');
const reversed = await read('mark-reversed');

const icons = [];
for (const size of [16, 32, 48]) icons.push({ size, png: await square(small, size) });
await writeFile('public/favicon.ico', toIco(icons));
await writeFile('public/favicon.svg', small);
await writeFile(
  'public/apple-touch-icon.png',
  await square(mark, 180, { ground: '#fff', room: 0.8 }),
);
await writeFile('public/icon-192.png', await square(mark, 192, { ground: '#fff', room: 0.86 }));
await writeFile('public/icon-512.png', await square(mark, 512, { ground: '#fff', room: 0.86 }));
// Phones may cut this one to a circle, so the mark stays well inside.
await writeFile(
  'public/icon-maskable.png',
  await square(reversed, 512, { ground: INK, room: 0.58 }),
);

const server = await preview({ preview: { port: 4319, strictPort: true } });
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  reducedMotion: 'reduce',
  bypassCSP: true,
});
await page.goto('http://localhost:4319/');
await page.locator('[data-stage="ready"]').waitFor();
await page.evaluate(
  ({ lockup, paint }) => {
    document.querySelector('header')?.remove();
    const stage = document.querySelector('[data-stage]');
    if (!(stage instanceof HTMLElement)) throw new Error('No stage');
    stage.style.height = '630px';
    for (const part of stage.querySelectorAll(':scope > div')) part.remove();
    const card = document.createElement('div');
    card.style.cssText =
      'position:relative;padding:52px 56px;width:560px;height:630px;box-sizing:border-box;display:flex;flex-direction:column';
    card.innerHTML = `${lockup}<p class="wide" style="font-size:62px;margin-top:auto">Twelve homes you can stand inside</p><p style="font-size:25px;font-weight:650;margin-top:22px;line-height:1.3;max-width:15em;text-wrap:balance">Walk through the floor plan before you visit.</p>`;
    const logo = card.querySelector('svg');
    logo.style.cssText = 'width:330px;margin-left:-4px;flex:none';
    // The window in the logo is white on paint, as it is in the page header.
    logo.querySelector('path').setAttribute('fill', '#fff');
    stage.append(card);
    document.body.style.background = paint;
  },
  { lockup: await read('lockup'), paint: PAINT },
);
await page.waitForTimeout(1200);
await page.screenshot({ path: 'public/share.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });

await browser.close();
await server.close();
