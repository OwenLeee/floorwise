import { cities } from '../data/cities';
import { homes } from '../data/homes';
import type { FloorPlan, Home, Room } from '../data/types';

const SQUARE_FEET_PER_M2 = 10.764;
const METRES_PER_INCH = 0.0254;
/** Room sizes are measured between wall faces. */
export const WALL_ALLOWANCE = 0.12;

export const roomArea = (room: Pick<Room, 'width' | 'depth'>): number =>
  Math.max(0, (room.width - WALL_ALLOWANCE) * (room.depth - WALL_ALLOWANCE));

/** The floor area of a plan. Balconies and the open space over a double-height room do not count. */
export const planArea = (plan: FloorPlan): number =>
  plan.storeys.reduce((total, storey) => {
    const open = storey.rooms
      .filter((room) => room.use === 'void')
      .reduce((sum, room) => sum + room.width * room.depth, 0);
    return total + storey.width * storey.depth - open;
  }, 0);

const areas = new Map(homes.map((home) => [home.id, planArea(home.plan)]));
export const homeArea = (home: Home): number => areas.get(home.id) ?? planArea(home.plan);
export const homeSquareFeet = (home: Home): number =>
  Math.round(homeArea(home) * SQUARE_FEET_PER_M2);

const group = (value: number): string => value.toLocaleString('en-CA');

export const formatRent = (home: Home): string => cities[home.city].currency + group(home.rent);
export const formatHomeArea = (home: Home): string =>
  `${group(homeSquareFeet(home))} ${cities[home.city].areaUnit}`;
export const formatRoomArea = (home: Home, room: Room): string =>
  cities[home.city].roomUnit === 'm²'
    ? `${roomArea(room).toFixed(1)} m²`
    : `${Math.round(roomArea(room) * SQUARE_FEET_PER_M2)} sq ft`;

export function formatLength(home: Home, metres: number): string {
  if (home.city === 'hong-kong') return `${metres.toFixed(1)} m`;
  const inches = Math.round(metres / METRES_PER_INCH);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
}

export const formatBedrooms = (count: number): string =>
  count === 0 ? 'Studio' : `${count} bedroom${count > 1 ? 's' : ''}`;

/** "in a studio", "2 bedrooms": the label as it reads inside a sentence. */
export const formatBedroomsInline = (count: number): string => formatBedrooms(count).toLowerCase();

/** For a map pin: 2,150 is "2.2k". Rounds whole hundreds, because `toFixed` would give "2.1k". */
export const formatShortRent = ({ rent }: Pick<Home, 'rent'>): string =>
  `${Math.round(rent / 100) / 10}k`;
