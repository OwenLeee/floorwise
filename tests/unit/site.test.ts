import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import missingAsset from '../../api/missing-asset';
import { shippedPackages, thirdPartyNotices } from '../../scripts/third-party-notices';
import { loadPage } from '../../src/load-page';
import hosting from '../../vercel.json';

const headersFor = (path: string) =>
  Object.fromEntries(
    hosting.headers
      .filter(({ source }) => new RegExp(`^${source}$`).test(path))
      .flatMap(({ headers }) => headers.map(({ key, value }) => [key, value])),
  );

describe('security headers', () => {
  const everywhere = headersFor('/');

  it('allows only this site and the map tiles', () => {
    const policy = Object.fromEntries(
      (everywhere['Content-Security-Policy'] ?? '').split('; ').map((directive) => {
        const [name, ...sources] = directive.split(' ');
        return [name, sources.join(' ')];
      }),
    );
    expect(policy).toEqual({
      'default-src': "'none'",
      'script-src': "'self'",
      'worker-src': "'self'",
      'style-src': "'self'",
      'font-src': "'self'",
      'img-src': "'self' data: blob:",
      'connect-src': "'self' https://tiles.openfreemap.org",
      'manifest-src': "'self'",
      'base-uri': "'none'",
      'form-action': "'none'",
      'frame-ancestors': "'none'",
      'upgrade-insecure-requests': '',
    });
  });
  it.each([
    ['Strict-Transport-Security', /^max-age=\d{8,}/],
    ['X-Content-Type-Options', /^nosniff$/],
    ['X-Frame-Options', /^DENY$/],
    ['Referrer-Policy', /^strict-origin-when-cross-origin$/],
    ['Cross-Origin-Opener-Policy', /^same-origin$/],
    ['Permissions-Policy', /camera=\(\), geolocation=\(\), microphone=\(\)/],
  ])('sends %s with every page', (name, value) => {
    for (const path of ['/', '/homes/slipway-court', '/assets/index.js']) {
      expect(headersFor(path)[name]).toMatch(value);
    }
  });
  it('keeps invented homes out of search engines, and files in the cache', () => {
    expect(headersFor('/homes/slipway-court')['X-Robots-Tag']).toBe('noindex');
    expect(everywhere['X-Robots-Tag']).toBeUndefined();
    expect(headersFor('/assets/index.js')['Cache-Control']).toContain('immutable');
  });
  // How Vercel puts these together is not tested here. The README says how to check the live site.
  it('has an answer of its own for a missing file, which nobody keeps', () => {
    expect(hosting.rewrites).toContainEqual({
      source: '/assets/(.*)',
      destination: '/api/missing-asset',
    });
    const answer = missingAsset.fetch();
    expect(answer.status).toBe(404);
    expect(answer.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('third-party notices', () => {
  const text = thirdPartyNotices();

  it('carries a copyright line and licence for every package that ships', () => {
    const names = shippedPackages().map(([path]) => path);
    expect(names.length).toBeGreaterThan(25);
    for (const path of names) {
      const name = path.split('node_modules/').at(-1) ?? '';
      const start = text.indexOf(`\n${name} `);
      expect(start, name).toBeGreaterThan(-1);
      const part = text.slice(start, text.indexOf('-'.repeat(80), start));
      expect(part, name).toMatch(/copyright|\(c\)|©/i);
    }
  });
  it('covers the parts that visitors see most', () => {
    for (const name of ['react-dom', 'three', 'maplibre-gl', 'tailwindcss', 'archivo']) {
      expect(text).toContain(`${name} `);
    }
    expect(text).toContain('SIL OPEN FONT LICENSE');
    expect(text).toContain('Open Database License');
  });
  it('is there during development too, before any build', async () => {
    const server = await createServer({ logLevel: 'silent', server: { port: 0 } });
    try {
      await server.listen();
      const [address = ''] = server.resolvedUrls?.local ?? [];
      const answer = await fetch(new URL('/third-party-notices.txt', address));
      expect(answer.headers.get('content-type')).toContain('text/plain');
      expect(await answer.text()).toBe(text);
    } finally {
      await server.close();
    }
  });
});

describe('page code that does not load', () => {
  const gone = () => Promise.reject(new Error('404'));
  const tab = (wasReloaded: boolean, isOnline = true) => ({
    wasReloaded: () => wasReloaded,
    isOnline: () => isOnline,
    reload: vi.fn(),
  });

  it('reloads once, for the new version', async () => {
    const first = tab(false);
    loadPage(gone, first);
    await new Promise((resolve) => setTimeout(resolve));
    expect(first.reload).toHaveBeenCalledOnce();
  });
  it('shows the error when a reload did not help, or cannot', async () => {
    for (const each of [tab(true), tab(false, false)]) {
      await expect(loadPage(gone, each)).rejects.toThrow('404');
      expect(each.reload).not.toHaveBeenCalled();
    }
  });
});

it('describes the share picture in the same words everywhere', () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const [, alt] = /!\[(.+?)\]\(public\/share\.png\)/.exec(read('README.md')) ?? [];
  const [, tag] = /og:image:alt" content="(.+?)"/.exec(read('index.html')) ?? [];
  expect(tag?.replaceAll('&quot;', '"')).toBe(alt);
});
