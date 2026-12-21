import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { homes } from '../../src/data/homes';
import { buildLandscape } from '../../src/three/scenery/landscape';
import { FLAT } from '../../src/three/storey-model';

describe.each(homes)('the landscape round $name', (home) => {
  it('keeps roads clear of the water when it is pressed flat', () => {
    const levels = new Set<number>();
    buildLandscape(home, false).traverse((part) => {
      const { position } = (part as Mesh).geometry?.attributes ?? {};
      if (!position) return;
      for (let i = 0; i < position.count; i += 3) {
        const [a = 0, b, c] = [0, 1, 2].map((corner) => position.getY(i + corner));
        // Water and roads lie flat, and lower than anything that stands on them.
        if (a === b && b === c && a < 0.05) levels.add(a);
      }
    });
    const sorted = [...levels].sort((a, b) => a - b);
    sorted.slice(1).forEach((level, i) => {
      // The camera cannot tell two surfaces apart if they are much closer than this.
      expect((level - (sorted[i] ?? 0)) * FLAT).toBeGreaterThan(0.0005);
    });
  });
});
