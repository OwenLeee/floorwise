import type { Home, Point, Room, Viewpoint } from '../data/types';
import saved from '../data/viewpoints.json';

export interface PlacedRoom extends Room {
  /** Which storey of the home it is on, from 0. */
  storey: number;
  /** Used in addresses, such as /homes/slipway-court/plan?room=main-bedroom */
  slug: string;
}
export interface StandableRoom extends PlacedRoom {
  viewpoint: Viewpoint;
}

const viewpoints = saved as unknown as Record<
  string,
  Record<string, { stand: Point; lookAt: Point; window?: Point }>[]
>;

export const slugify = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const cache = new WeakMap<Home, readonly PlacedRoom[]>();

export function roomsOf(home: Home): readonly PlacedRoom[] {
  let rooms = cache.get(home);
  if (!rooms) {
    rooms = home.plan.storeys.flatMap((storey, index) =>
      storey.rooms.map((room) => {
        const viewpoint = viewpoints[home.plan.id]?.[index]?.[room.name];
        return {
          ...room,
          storey: index,
          slug: slugify(room.name),
          ...(viewpoint && { viewpoint }),
        };
      }),
    );
    cache.set(home, rooms);
  }
  return rooms;
}

const isPlaceToStand = (room: PlacedRoom): room is StandableRoom => room.viewpoint !== undefined;
export const standableRooms = (home: Home): readonly StandableRoom[] =>
  roomsOf(home).filter(isPlaceToStand);
export const findRoom = (home: Home, slug: string | null): StandableRoom | undefined =>
  standableRooms(home).find((room) => room.slug === slug);

/** Rooms worth a picture: living rooms and bedrooms first. */
export const roomsToPicture = (home: Home): readonly StandableRoom[] => {
  const rooms = standableRooms(home);
  const isMain = (room: Room) => room.use === 'living' || room.use === 'sleeping';
  return [...rooms.filter(isMain), ...rooms.filter((room) => !isMain(room))];
};
