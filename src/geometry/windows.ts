import type { Home, Point, Room, Storey } from '../data/types';
import { centreOf, contains, isWindow, type PlacedOpening, wallParts } from './walls';

export interface RoomWindow {
  centre: Point;
  opening: PlacedOpening;
  /** Compass bearing you look towards through it. */
  bearing: number;
}

const turn = (bearing: number): number => ((bearing % 360) + 360) % 360;

/** Every window in the walls round a room. */
export function windowsOf(home: Home, storey: Storey, room: Room): RoomWindow[] {
  const found: RoomWindow[] = [];
  for (const wall of storey.walls) {
    for (const opening of wallParts(wall).openings) {
      if (!isWindow(opening)) continue;
      const centre = centreOf(opening.rect);
      if (!contains(room, centre, 0.2)) continue;
      const side = opening.horizontal ? (centre[1] < 0.3 ? 0 : 180) : centre[0] < 0.3 ? 270 : 90;
      found.push({ centre, opening, bearing: turn(home.topFaces + side) });
    }
  }
  return found;
}

/** How much a window lets you see. Bays and glass doors count for more than casements. */
const reachOf = ({ opening }: RoomWindow): number =>
  opening.length * (opening.kind === 'casement' ? 1 : 1.6);

/** The largest window on the glassiest side of the living room. It sets the way a home faces. */
export function mainWindow(home: Home): RoomWindow | undefined {
  const storey = home.plan.storeys[0];
  const livingRoom = storey?.rooms.find((room) => room.use === 'living');
  if (!storey || !livingRoom) return undefined;
  const windows = windowsOf(home, storey, livingRoom);
  const reachOfSide = (bearing: number) =>
    windows
      .filter((window) => window.bearing === bearing)
      .reduce((sum, window) => sum + reachOf(window), 0);
  return windows.toSorted(
    (a, b) => reachOfSide(b.bearing) - reachOfSide(a.bearing) || reachOf(b) - reachOf(a),
  )[0];
}

const COMPASS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;
export const compassName = (bearing: number): string =>
  COMPASS[Math.round(turn(bearing) / 45) % 8] ?? 'north';
export const homeFaces = (home: Home): string => compassName(mainWindow(home)?.bearing ?? 0);

/** How far to sweep clockwise from the start of a sector to its end. */
export const sweep = ([from, to]: readonly [number, number]): number =>
  to < from ? to + 360 - from : to - from;
export const inSector = (sector: readonly [number, number], bearing: number): boolean =>
  turn(bearing - sector[0]) <= sweep(sector);
