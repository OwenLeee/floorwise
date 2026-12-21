import { describe, expect, it } from 'vitest';
import { findHome, homes } from '../../src/data/homes';
import { bay, casement, door, inside, item, outside } from '../../src/data/plans/builders';
import type { FurnitureKind, Home, Side } from '../../src/data/types';
import saved from '../../src/data/viewpoints.json';
import { filterHomes, readFilters } from '../../src/geometry/filter-homes';
import { furnitureBoxes } from '../../src/geometry/furniture';
import {
  formatBedrooms,
  formatHomeArea,
  formatLength,
  formatRent,
  formatShortRent,
  homeArea,
  roomArea,
} from '../../src/geometry/measure';
import { planExtent } from '../../src/geometry/plan-extent';
import { findRoom, roomsToPicture, slugify } from '../../src/geometry/rooms';
import { wallParts } from '../../src/geometry/walls';
import { compassName, inSector, sweep } from '../../src/geometry/windows';

const home = (id: string): Home => {
  const found = findHome(id);
  if (!found) throw new Error(`No home called ${id}`);
  return found;
};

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

describe('sizes', () => {
  it('measures rooms between wall faces', () => {
    expect(roomArea({ width: 3.12, depth: 4.12 })).toBeCloseTo(12);
  });
  it('does not count the open space over a double-height room', () => {
    expect(homeArea(home('ropewalk-lofts'))).toBeCloseTo(6.2 * 9.4 * 2 - 6.2 * 5.2);
  });
  it('uses the words and units of each city', () => {
    expect(formatRent(home('slipway-court'))).toBe('HK$18,800');
    expect(formatHomeArea(home('slipway-court'))).toBe('481 ft²');
    expect(formatRent(home('blue-heron-row'))).toBe('C$5,400');
    expect([2150, 2850, 9800, 21500, 5000].map((rent) => formatShortRent({ rent }))).toEqual([
      '2.2k',
      '2.9k',
      '9.8k',
      '21.5k',
      '5k',
    ]);
    expect(formatHomeArea(home('blue-heron-row'))).toBe('1,254 sq ft');
    expect(formatLength(home('slipway-court'), 6.25)).toBe('6.3 m');
    expect(formatLength(home('blue-heron-row'), 3.048)).toBe('10′0″');
    expect([0, 1, 3].map(formatBedrooms)).toEqual(['Studio', '1 bedroom', '3 bedrooms']);
  });
});

describe('rooms', () => {
  it('makes a tidy address', () => {
    expect(slugify('Bathroom and laundry')).toBe('bathroom-and-laundry');
  });
  it('finds a room by its address and ignores anything else', () => {
    expect(findRoom(home('slipway-court'), 'main-bedroom')?.name).toBe('Main bedroom');
    expect(findRoom(home('slipway-court'), 'ballroom')).toBeUndefined();
    expect(findRoom(home('slipway-court'), null)).toBeUndefined();
  });
  it('has a living room or bedroom for the first picture of every home', () => {
    for (const each of homes) {
      expect(['living', 'sleeping']).toContain(roomsToPicture(each)[0]?.use);
    }
  });
  it('has a saved place to stand for every plan', () => {
    expect(Object.keys(saved).sort()).toEqual(homes.map(({ plan }) => plan.id).sort());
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

describe('drawings', () => {
  it('leave room for bay windows and put storeys side by side', () => {
    const storey = {
      width: 4,
      depth: 3,
      walls: [outside([0, 0], [4, 0], bay(1, 1)), outside([0, 3], [4, 3])],
      rooms: [],
      furniture: [],
    };
    const extent = planExtent({ id: 'test', storeys: [storey, storey] });
    expect(extent.top).toBe(0.6);
    expect(extent.offsets).toEqual([0, 4.9]);
    expect(extent.width).toBeCloseTo(8.9 + 0.28);
  });
});

describe('filters', () => {
  const read = (city: string | undefined, search = '') =>
    readFilters(city, new URLSearchParams(search));

  it('sorts from smallest by default', () => {
    const areas = filterHomes(read(undefined)).map(homeArea);
    expect(areas).toHaveLength(12);
    expect(areas).toEqual([...areas].sort((a, b) => a - b));
  });
  it('filters by size and rent together', () => {
    const found = filterHomes(read('hong-kong', 'beds=2&max=20000'));
    expect(found.length).toBeGreaterThan(0);
    for (const each of found) {
      expect(each).toMatchObject({ city: 'hong-kong', bedrooms: 2 });
      expect(each.rent).toBeLessThanOrEqual(20000);
    }
  });
  it('sorts by rent, and by rent for the space', () => {
    const rents = filterHomes(read('vancouver', 'sort=rent')).map(({ rent }) => rent);
    expect(rents).toEqual([...rents].sort((a, b) => a - b));
    const values = filterHomes(read('vancouver', 'sort=value')).map((h) => h.rent / homeArea(h));
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });
  it('ignores what it does not know, and rents without a city', () => {
    expect(read('atlantis', 'beds=99&max=1&sort=magic&view=xray')).toEqual({
      city: undefined,
      bedrooms: undefined,
      maxRent: undefined,
      sort: 'size',
      view: 'plans',
    });
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(read(name).city, name).toBeUndefined();
    }
    expect(read(undefined, 'max=20000&sort=rent')).toMatchObject({
      maxRent: undefined,
      sort: 'size',
    });
    expect(read('vancouver', 'max=20000').maxRent).toBeUndefined();
  });
});
