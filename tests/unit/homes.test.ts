import { describe, expect, it } from 'vitest';
import { cities, cityIds } from '../../src/data/cities';
import { homes, homesIn } from '../../src/data/homes';
import { surroundings } from '../../src/data/surroundings';
import type {
  Feature,
  Furniture,
  FurnitureKind,
  Point,
  RoomUse,
  Side,
  Storey,
  Wall,
} from '../../src/data/types';
import { furnitureBoxes } from '../../src/geometry/furniture';
import { homeArea, planArea } from '../../src/geometry/measure';
import { roomsOf, standableRooms } from '../../src/geometry/rooms';
import {
  BAY_DEPTH,
  bayDirection,
  centreOf,
  contains,
  isWindow,
  type PlacedOpening,
  type Rect,
  wallParts,
} from '../../src/geometry/walls';
import { homeFaces, inSector, mainWindow } from '../../src/geometry/windows';
import { walkThrough } from './walk';

const overlap = (a: Rect, b: Rect) =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.depth, b.y + b.depth) - Math.max(a.y, b.y),
  );

/** Half the thickness of an outside wall. */
const HALF_WALL = 0.1;
/** Furniture may sink this far into a wall: the drawings round to the nearest few centimetres. */
const SLACK = 0.035;

const placed = ({ walls }: Storey): (PlacedOpening & { wall: Wall })[] =>
  walls.flatMap((wall) => wallParts(wall).openings.map((opening) => ({ ...opening, wall })));

/** How far something reaches into the quarter circle that a door sweeps, in metres. */
function reachIntoSwing(piece: Rect, { hinge, ajar, shut, length }: PlacedOpening): number {
  const [left, right] = [
    Math.min(hinge[0], ajar[0], shut[0]),
    Math.max(hinge[0], ajar[0], shut[0]),
  ];
  const [top, bottom] = [
    Math.min(hinge[1], ajar[1], shut[1]),
    Math.max(hinge[1], ajar[1], shut[1]),
  ];
  if (overlap(piece, { x: left, y: top, width: right - left, depth: bottom - top }) <= 0) return 0;
  const nearest: Point = [
    Math.max(piece.x, Math.min(piece.x + piece.width, hinge[0])),
    Math.max(piece.y, Math.min(piece.y + piece.depth, hinge[1])),
  ];
  return Math.max(0, length - Math.hypot(nearest[0] - hinge[0], nearest[1] - hinge[1]));
}

/** The kinds of room each piece belongs in. Anything not listed can stand anywhere. */
const belongsIn: Partial<Record<FurnitureKind, readonly RoomUse[]>> = {
  basin: ['bathroom'],
  bath: ['bathroom'],
  bed: ['sleeping', 'living'],
  'clothes-rail': ['storage'],
  'coffee-table': ['living'],
  counter: ['kitchen'],
  fridge: ['kitchen'],
  island: ['kitchen'],
  shower: ['bathroom'],
  sofa: ['living'],
  stool: ['kitchen'],
  toilet: ['bathroom'],
  'tv-unit': ['living'],
  vanity: ['bathroom'],
  wardrobe: ['sleeping', 'living'],
  washer: ['storage', 'bathroom'],
  worktop: ['kitchen'],
};
/** These have a wall behind them. */
const againstWall: ReadonlySet<FurnitureKind> = new Set([
  'basin',
  'bed',
  'clothes-rail',
  'counter',
  'desk',
  'fridge',
  'toilet',
  'tv-unit',
  'vanity',
  'wardrobe',
  'washer',
  'worktop',
]);

const opposite: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
/** A strip of floor along one side of a piece. */
function beside({ x, y, width, depth }: Rect, side: Side, strip: number): Rect {
  if (side === 'north') return { x, y: y - strip, width, depth: strip };
  if (side === 'south') return { x, y: y + depth, width, depth: strip };
  if (side === 'west') return { x: x - strip, y, width: strip, depth };
  return { x: x + width, y, width: strip, depth };
}
const isBeside = (piece: Furniture, side: Side, strip: number, others: readonly Rect[]) =>
  others.some((other) => overlap(beside(piece, side, strip), other) > 0);

/**
 * The way each main window faces, written down a second time on purpose. A home turned by mistake
 * can still have water somewhere in front of it, so the scenery alone cannot catch that.
 */
const faces: Record<string, string> = {
  'lamplighter-building': 'south-west',
  'tramline-mansion': 'north',
  'clocktower-court': 'south',
  'slipway-court': 'south',
  'riverbend-court': 'north-east',
  'lotus-pond-house': 'south-east',
  'sawmill-point': 'north',
  'driftwood-tower': 'south-west',
  'floatplane-place': 'north',
  'ropewalk-lofts': 'north',
  'blue-heron-row': 'north',
  'plum-tree-house': 'west',
};

describe('the list of homes', () => {
  it('has six in each city', () => {
    for (const city of cityIds) expect(homesIn(city)).toHaveLength(6);
  });
  it('gives every home its own address, name, paint and plan', () => {
    for (const of of ['id', 'name', 'paint', 'plan'] as const) {
      expect(new Set(homes.map((home) => home[of])).size).toBe(homes.length);
    }
    for (const { id } of homes) expect(cityIds).not.toContain(id);
  });
  it('offers rent limits that each leave some homes in and some out', () => {
    for (const city of cityIds) {
      const within = cities[city].rentCaps.map(
        (cap) => homesIn(city).filter(({ rent }) => rent <= cap).length,
      );
      for (const count of within) {
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThan(homesIn(city).length);
      }
      expect(new Set(within).size, 'each limit gives a different list').toBe(within.length);
    }
  });
});

describe.each(homes)('$name', (home) => {
  const { storeys } = home.plan;

  it('has a believable size and the bedrooms it claims', () => {
    expect(homeArea(home)).toBeCloseTo(planArea(home.plan));
    expect(homeArea(home)).toBeGreaterThan(15);
    expect(homeArea(home)).toBeLessThan(130);
    const bedrooms = roomsOf(home).filter(({ use }) => use === 'sleeping').length;
    expect(bedrooms).toBe(home.bedrooms);
  });

  it('is on the floor that its label says', () => {
    const [, floor, total] =
      /^(\d+)(?:st|nd|rd|th)\b.* of (\d+) floors$/.exec(home.floorLabel) ?? [];
    // Homes on the street have no floor number in their label.
    expect(home.storey).toBe(Number(floor ?? 1));
    if (total) expect(home.storey + storeys.length - 1).toBeLessThanOrEqual(Number(total));
  });

  it('puts every bit of floor in exactly one room', () => {
    for (const { rooms, width, depth } of storeys) {
      const doubled = rooms.flatMap((room, i) =>
        rooms
          .slice(i + 1)
          .filter((other) => overlap(room, other) > 0.001)
          .map((other) => `${room.name} / ${other.name}`),
      );
      expect(doubled).toEqual([]);
      for (const room of rooms) {
        expect(Math.min(room.x, room.y), room.name).toBeGreaterThanOrEqual(0);
        expect(room.x + room.width, room.name).toBeLessThanOrEqual(width + 0.001);
        expect(room.y + room.depth, room.name).toBeLessThanOrEqual(depth + 0.001);
      }
      const named = rooms.reduce((sum, room) => sum + room.width * room.depth, 0);
      expect(named).toBeCloseTo(width * depth);
    }
  });

  it('gives every room you can stand in its own name in the address', () => {
    const slugs = standableRooms(home).map(({ slug }) => slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('lets you walk from the front door to every room', () => {
    const floors = walkThrough(home);
    const shutOut = roomsOf(home)
      .filter(({ use }) => use !== 'void' && use !== 'stairwell')
      .filter(
        (room) => !floors[room.storey]?.reaches(room) && !floors[room.storey]?.opensOnto(room),
      )
      .map(({ name }) => name);
    expect(shutOut).toEqual([]);
  });

  it('puts you on open floor inside the room you chose', () => {
    const floors = walkThrough(home);
    for (const room of standableRooms(home)) {
      const { stand } = room.viewpoint;
      // The kitchen of a studio is too small to stand in, so you stand just beside it.
      expect(contains(room, stand, home.bedrooms === 0 ? 1.5 : 0), room.name).toBe(true);
      expect(floors[room.storey]?.reachesPoint(stand), room.name).toBe(true);
    }
  });

  it('keeps openings inside their walls and apart from each other', () => {
    for (const { walls } of storeys) {
      for (const wall of walls) {
        const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
        const inOrder = [...wall.openings].sort((a, b) => a.at - b.at);
        let end = 0;
        for (const opening of inOrder) {
          expect(opening.at).toBeGreaterThanOrEqual(end);
          end = opening.at + opening.length;
        }
        expect(end).toBeLessThanOrEqual(length);
      }
    }
  });

  it('keeps furniture out of walls, doorways and other furniture', () => {
    const clashes: string[] = [];
    for (const { walls, furniture } of storeys) {
      const parts = walls.map(wallParts);
      furniture.forEach((piece, i) => {
        for (const { solid, openings } of parts) {
          if (solid.some((rect) => overlap(piece, rect) > 0.06))
            clashes.push(`${piece.kind} / wall`);
          for (const opening of openings) {
            if (opening.kind === 'door' && overlap(piece, opening.rect) > 0.02) {
              clashes.push(`${piece.kind} / door`);
            }
          }
        }
        for (const other of furniture.slice(i + 1)) {
          if (overlap(piece, other) > 0.05) clashes.push(`${piece.kind} / ${other.kind}`);
        }
      });
    }
    expect(clashes).toEqual([]);
  });

  it('keeps furniture inside the walls, in the right kind of room', () => {
    const lost: string[] = [];
    for (const { rooms, furniture, width, depth } of storeys) {
      const edge = HALF_WALL - SLACK;
      for (const piece of furniture) {
        if (
          piece.x < edge ||
          piece.y < edge ||
          piece.x + piece.width > width - edge ||
          piece.y + piece.depth > depth - edge
        ) {
          lost.push(`${piece.kind} goes through an outside wall`);
        }
        const room = rooms.find((each) => contains(each, centreOf(piece)));
        const allowed = belongsIn[piece.kind];
        if (!room || (allowed && !allowed.includes(room.use))) {
          lost.push(`${piece.kind} in ${room?.name ?? 'no room'}`);
        }
      }
    }
    expect(lost).toEqual([]);
  });

  it('has one hob', () => {
    const hobs = storeys
      .flatMap(({ furniture }) =>
        furniture.filter(({ kind }) => belongsIn[kind]?.[0] === 'kitchen'),
      )
      .flatMap(furnitureBoxes)
      .filter(({ finish }) => finish === 'dark');
    expect(hobs).toHaveLength(1);
  });

  it('turns furniture the right way round', () => {
    const wrong: string[] = [];
    for (const { walls, furniture } of storeys) {
      const solid = walls.map((wall) => wallParts(wall).full);
      const ofKind = (...kinds: FurnitureKind[]) =>
        furniture.filter(({ kind }) => kinds.includes(kind));
      for (const piece of furniture) {
        const { kind, back, x, y } = piece;
        const front = opposite[back];
        const isRight = againstWall.has(kind)
          ? isBeside(piece, back, 0.2, solid)
          : kind === 'sofa'
            ? isBeside(piece, front, 1, ofKind('coffee-table')) ||
              (ofKind('coffee-table').length === 0 && isBeside(piece, back, 0.2, solid))
            : kind === 'chair'
              ? isBeside(piece, front, 0.2, ofKind('table', 'desk'))
              : true;
        if (!isRight) wrong.push(`${kind} at ${x}, ${y} with its back to the ${back}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('lets every door open all the way, inside the home', () => {
    const blocked: string[] = [];
    for (const storey of storeys) {
      for (const door of placed(storey).filter(({ kind }) => kind === 'door')) {
        const outline: Rect = { x: 0, y: 0, width: storey.width, depth: storey.depth };
        const at = `door at ${door.hinge.join(', ')}`;
        if (!contains(outline, door.ajar, 0.001)) blocked.push(`${at} opens past the outline`);
        for (const piece of storey.furniture) {
          if (reachIntoSwing(piece, door) > 0.02) blocked.push(`${at} hits the ${piece.kind}`);
        }
      }
    }
    expect(blocked).toEqual([]);
  });

  it('opens bedroom doors into the bedroom, not into the way past it', () => {
    const wrong: string[] = [];
    for (const storey of storeys) {
      for (const { kind, wall, rect, hinge, ajar } of placed(storey)) {
        if (kind !== 'door' || wall.kind !== 'inside') continue;
        const [x, y] = centreOf(rect);
        const [across, down] = [Math.sign(ajar[0] - hinge[0]), Math.sign(ajar[1] - hinge[1])];
        const roomAt = (step: number) =>
          storey.rooms.find((room) => contains(room, [x + across * step, y + down * step]));
        const [into, from] = [roomAt(0.3), roomAt(-0.3)];
        // Small kitchens and bathrooms may open outwards, as they often do in Hong Kong.
        if (from?.use === 'sleeping' && into?.use !== 'bathroom' && into?.use !== 'storage') {
          wrong.push(`the door of the ${from.name} opens into the ${into?.name}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps the way through every glass door clear', () => {
    for (const storey of storeys) {
      for (const { kind, rect, length, horizontal } of placed(storey)) {
        if (kind !== 'sliding') continue;
        const strip: Rect = horizontal
          ? { ...rect, y: rect.y - 0.45, depth: rect.depth + 0.9 }
          : { ...rect, x: rect.x - 0.45, width: rect.width + 0.9 };
        const taken = storey.furniture
          .filter((piece) => overlap(piece, strip) > 0)
          .reduce((sum, piece) => sum + (horizontal ? piece.width : piece.depth), 0);
        expect(taken / length).toBeLessThan(0.25);
      }
    }
  });

  it('has windows only in outside walls, with bays that step outwards', () => {
    for (const storey of storeys) {
      const { width, depth, walls } = storey;
      for (const { kind, from, to } of walls) {
        const isOnEdge = [
          [from[0], to[0], width],
          [from[1], to[1], depth],
        ].some(([a, b, far]) => a === b && (a === 0 || a === far));
        expect(isOnEdge, `${kind} wall from ${from}`).toBe(kind === 'outside');
      }
      for (const opening of placed(storey).filter(isWindow)) {
        expect(opening.wall.kind).toBe('outside');
        if (opening.kind !== 'bay') continue;
        const [x, y] = centreOf(opening.rect);
        const step = bayDirection(opening.wall) * BAY_DEPTH;
        const glass: Point = opening.horizontal ? [x, y + step] : [x + step, y];
        expect(contains({ x: 0, y: 0, width, depth }, glass), `bay at ${x}, ${y}`).toBe(false);
      }
    }
  });

  it('starts you off looking into the room, with its best window in sight', () => {
    for (const room of standableRooms(home)) {
      const { stand, lookAt, window } = room.viewpoint;
      const towards = ([x, y]: Point) => Math.atan2(x - stand[0], y - stand[1]);
      const angleTo = (target: Point) => {
        const turn = Math.abs(towards(target) - towards(lookAt)) % (Math.PI * 2);
        return (Math.min(turn, Math.PI * 2 - turn) * 180) / Math.PI;
      };
      const windows = placed(storeys[room.storey] as Storey)
        .filter(isWindow)
        .map(({ rect }) => centreOf(rect))
        .filter((centre) => contains(room, centre, 0.2));
      if (window) {
        expect(
          windows.some(([x, y]) => Math.hypot(x - window[0], y - window[1]) < 0.01),
          `${room.name}: the saved window is one of its own`,
        ).toBe(true);
        expect(angleTo(window), `${room.name}: degrees from its window`).toBeLessThan(26);
      } else {
        expect(angleTo(centreOf(room)), `${room.name}: degrees from its middle`).toBeLessThan(40);
      }
    }
  });

  it('faces the way it should', () => {
    expect(homeFaces(home)).toBe(faces[home.id]);
  });

  it('looks out on what its page says', () => {
    const window = mainWindow(home);
    if (!window) throw new Error('No window in the living room');
    /** Someone in the room sees about this many degrees to each side through a window. */
    const half = 30;
    const view = [window.bearing - half, window.bearing + half] as const;
    const isInView = (feature: Feature): boolean => {
      if ('sector' in feature) {
        const [from, to] = feature.sector;
        return (
          inSector(view, from) || inSector(view, to) || inSector(feature.sector, window.bearing)
        );
      }
      return inSector(view, feature.bearing);
    };
    const seen = new Set(
      surroundings[home.surroundings].filter(isInView).map((feature) => feature.kind),
    );
    for (const kind of home.view.towards) expect(seen, `faces ${homeFaces(home)}`).toContain(kind);
  });
});
