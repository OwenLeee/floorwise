import type { Home, Viewpoint } from '../data/types';
import { findViewpoint, isStandable } from './find-viewpoint';

/** Plan id, then storey, then room name. */
export type ViewpointFile = Record<string, Record<string, Viewpoint>[]>;

export function allViewpoints(homes: readonly Home[]): ViewpointFile {
  return Object.fromEntries(
    homes.map(({ plan }) => [
      plan.id,
      plan.storeys.map((storey) => {
        const spots: Record<string, Viewpoint> = {};
        for (const room of storey.rooms) {
          if (!isStandable(room)) continue;
          const spot = room.viewpoint ?? findViewpoint(storey, room);
          if (spot) spots[room.name] = spot;
        }
        return spots;
      }),
    ]),
  );
}
