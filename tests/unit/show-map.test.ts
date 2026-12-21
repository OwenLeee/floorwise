import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MapEngine } from '../../src/map/engine';
import { showMap } from '../../src/map/show-map';

const engine = (): MapEngine => ({
  toScreen: () => [0, 0],
  fit: vi.fn(),
  focus: vi.fn(),
  zoomBy: vi.fn(),
  dispose: vi.fn(),
});
const settle = () => new Promise((resolve) => setTimeout(resolve));
const failure = () => Promise.reject(new Error('no network'));

function start(live: 'works' | 'fails', drawn: 'works' | 'fails') {
  const [liveMap, drawnMap] = [engine(), engine()];
  const shown: [MapEngine | undefined, string][] = [];
  let lose = () => {};
  const stop = showMap({
    live: (onLost) => {
      lose = onLost;
      return live === 'works' ? Promise.resolve(liveMap) : failure();
    },
    drawn: () => (drawn === 'works' ? Promise.resolve(drawnMap) : failure()),
    show: (next, status) => shown.push([next, status]),
  });
  return { liveMap, drawnMap, shown, stop, lose: () => lose() };
}

describe('the map on a page', () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  afterEach(() => vi.clearAllMocks());

  it('shows the live map', async () => {
    const { liveMap, shown } = start('works', 'works');
    await settle();
    expect(shown).toEqual([[liveMap, 'live']]);
  });
  it('shows the drawn map when the live one does not start', async () => {
    const { drawnMap, shown } = start('fails', 'works');
    await settle();
    expect(shown).toEqual([[drawnMap, 'drawn']]);
  });
  it('lets go of a live map that dies later, then shows the drawn one', async () => {
    const { liveMap, drawnMap, shown, lose } = start('works', 'works');
    await settle();
    lose();
    expect(shown.at(-1)).toEqual([undefined, 'loading']);
    expect(liveMap.dispose).toHaveBeenCalledOnce();
    await settle();
    expect(shown.at(-1)).toEqual([drawnMap, 'drawn']);
  });
  it('says so when both fail, at the start or later', async () => {
    const early = start('fails', 'fails');
    await settle();
    expect(early.shown).toEqual([[undefined, 'none']]);
    const late = start('works', 'fails');
    await settle();
    late.lose();
    await settle();
    expect(late.shown.at(-1)).toEqual([undefined, 'none']);
  });
  it('cleans up a map that arrives after the page has gone', async () => {
    const { liveMap, shown, stop } = start('works', 'works');
    stop();
    await settle();
    expect(shown).toEqual([]);
    expect(liveMap.dispose).toHaveBeenCalledOnce();
  });
});
