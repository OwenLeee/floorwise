import { describe, expect, it } from 'vitest';
import { homes } from '../../src/data/homes';
import { casement, door, inside, item, outside, room } from '../../src/data/plans/builders';
import type { Furniture, Room, Storey } from '../../src/data/types';
import { allViewpoints } from '../../src/geometry/all-viewpoints';
import { findViewpoint, isStandable } from '../../src/geometry/find-viewpoint';
import { contains } from '../../src/geometry/walls';

/** Small, so that the search is quick. CI checks the saved spots of the real homes. */
const bathroom = (...furniture: Furniture[]): Storey => ({
  width: 2.4,
  depth: 2,
  walls: [
    outside([0, 0], [2.4, 0], casement(0.8, 0.8)),
    outside([2.4, 0], [2.4, 2]),
    outside([0, 2], [2.4, 2]),
    inside([0, 0], [0, 2], door(1.2, 0.7, { swing: -1 })),
  ],
  rooms: [room('Bathroom', 'bathroom', 0, 0, 2.4, 2)],
  furniture,
});
const only = (storey: Storey): Room => storey.rooms[0] as Room;

describe('finding a place to stand', () => {
  it('looks towards the window from inside the room', () => {
    const storey = bathroom();
    const spot = findViewpoint(storey, only(storey));
    expect(spot?.window).toEqual([1.2, 0]);
    if (!spot) return;
    expect(contains(only(storey), spot.stand, -0.25)).toBe(true);
    // Up the page is north, where the window is.
    expect(spot.lookAt[1]).toBeLessThan(spot.stand[1]);
  });
  it('does not stand in the furniture', () => {
    const shower = item('shower', 1.2, 0.9, 1.1, 1);
    const storey = bathroom(shower);
    const spot = findViewpoint(storey, only(storey));
    expect(spot).toBeDefined();
    if (spot) expect(contains(shower, spot.stand)).toBe(false);
  });
  it('gives up on a room that is full', () => {
    const storey = bathroom(item('wardrobe', 0.1, 0.1, 2.2, 1.8));
    expect(findViewpoint(storey, only(storey))).toBeUndefined();
  });
  it('skips halls and closets', () => {
    expect(isStandable(room('Hall', 'hall', 0, 0, 2, 2))).toBe(false);
    expect(isStandable(room('Closet', 'storage', 0, 0, 2, 2))).toBe(false);
  });
  it('keeps a spot that was chosen by hand, and files spots by plan, storey and room', () => {
    const chosen = { stand: [1, 1], lookAt: [2, 1] } as const;
    const storey: Storey = {
      ...bathroom(),
      rooms: [
        room('Kitchen', 'kitchen', 0, 0, 1.2, 2, chosen),
        room('Hall', 'hall', 1.2, 0, 1.2, 2),
      ],
    };
    const home = { ...homes[0], plan: { id: 'test', storeys: [storey] } } as (typeof homes)[number];
    expect(allViewpoints([home])).toEqual({ test: [{ Kitchen: chosen }] });
  });
});
