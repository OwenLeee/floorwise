import { describe, expect, it } from 'vitest';
import { homes } from '../../src/data/homes';
import { casement, door, inside, item, outside } from '../../src/data/plans/builders';
import type { FurnitureKind, Side } from '../../src/data/types';
import { furnitureBoxes } from '../../src/geometry/furniture';
import { wallParts } from '../../src/geometry/walls';
import { compassName, inSector, sweep } from '../../src/geometry/windows';

describe('walls', () => {
  it('splits round openings, in any order', () => {
    const { solid, openings } = wallParts(inside([0, 0], [5, 0], door(3, 1), casement(1, 1)));
    expect(solid.map(({ x, width }) => [x, width])).toEqual([
      [0, 1],
      [2, 1],
      [4, 1],
    ]);
    expect(openings.map(({ kind }) => kind)).toEqual(['casement', 'door']);
  });
  it('runs outside walls past the corner, so that corners close', () => {
    const { full } = wallParts(outside([0, 0], [0, 4]));
    expect(full).toMatchObject({ x: -0.1, y: -0.1, width: 0.2 });
    expect(full.depth).toBeCloseTo(4.2);
  });
  it('hangs a door from either end', () => {
    const [left] = wallParts(inside([0, 0], [4, 0], door(1, 0.8))).openings;
    const [right] = wallParts(
      inside([0, 0], [4, 0], door(1, 0.8, { hinge: 'end', swing: -1 })),
    ).openings;
    expect(left).toMatchObject({ hinge: [1, 0], shut: [1.8, 0], ajar: [1, 0.8] });
    expect(right).toMatchObject({ hinge: [1.8, 0], shut: [1, 0], ajar: [1.8, -0.8] });
  });
});

describe('compass', () => {
  it('names bearings', () => {
    expect([0, 44, 90, 182, 338, 359, -90].map(compassName)).toEqual([
      'north',
      'north-east',
      'east',
      'south',
      'north',
      'north',
      'west',
    ]);
  });
  it('understands sectors that cross north', () => {
    expect(sweep([350, 20])).toBe(30);
    expect(inSector([350, 20], 5)).toBe(true);
    expect(inSector([-10, 20], 355)).toBe(true);
    expect(inSector([350, 20], 30)).toBe(false);
  });
});

describe('furniture', () => {
  const kinds = new Set(
    homes.flatMap(({ plan }) =>
      plan.storeys.flatMap(({ furniture }) => furniture.map(({ kind }) => kind)),
    ),
  );
  const sides: Side[] = ['north', 'east', 'south', 'west'];
  it.each([...kinds])('%s stays inside its rectangle, whichever way it faces', (kind) => {
    for (const back of sides) {
      const piece = item(kind as FurnitureKind, 2, 3, 1.4, 1.1, back);
      for (const box of furnitureBoxes(piece)) {
        expect(box.width).toBeGreaterThan(0);
        expect(box.depth).toBeGreaterThan(0);
        // The door of a washing machine stands out by a centimetre or so.
        expect(box.x).toBeGreaterThanOrEqual(2 - 0.02);
        expect(box.z).toBeGreaterThanOrEqual(3 - 0.02);
        expect(box.x + box.width).toBeLessThanOrEqual(3.4 + 0.02);
        expect(box.z + box.depth).toBeLessThanOrEqual(4.1 + 0.02);
      }
    }
  });
});
