import type { FloorPlan, Wall } from '../data/types';
import { isHorizontal } from './walls';

/** Storeys sit side by side on a drawing, this far apart. */
export const STOREY_GAP = 0.9;

export interface PlanExtent {
  /** Metres added on each side for bay windows, balconies and line thickness. */
  left: number;
  top: number;
  width: number;
  depth: number;
  /** Where each storey starts. */
  offsets: number[];
}

export function planExtent({ storeys }: FloorPlan): PlanExtent {
  const ground = storeys[0];
  if (!ground) throw new Error('A plan needs at least one storey');
  const balconies = ground.balconies ?? [];
  const bays = ground.walls.filter((wall) => wall.openings.some((o) => o.kind === 'bay'));
  const hasBay = (test: (wall: Wall) => boolean) => bays.some(test);

  const left = hasBay((w) => !isHorizontal(w) && w.from[0] === 0) ? 0.5 : 0.14;
  const right = hasBay((w) => !isHorizontal(w) && w.from[0] > 1) ? 0.6 : 0.14;
  const top = Math.max(
    0.14,
    hasBay((w) => isHorizontal(w) && w.from[1] === 0) ? 0.6 : 0,
    ...balconies.map((b) => 0.06 - b.y),
  );
  const bottom = Math.max(
    0.14,
    hasBay((w) => isHorizontal(w) && w.from[1] > 1) ? 0.6 : 0,
    ...balconies.map((b) => b.y + b.depth - ground.depth + 0.06),
  );

  const offsets: number[] = [];
  let x = 0;
  for (const storey of storeys) {
    offsets.push(x);
    x += storey.width + STOREY_GAP;
  }
  return {
    left,
    top,
    width: x - STOREY_GAP + left + right,
    depth: ground.depth + top + bottom,
    offsets,
  };
}
