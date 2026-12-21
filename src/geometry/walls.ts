import type { Opening, Point, Wall } from '../data/types';

/** A rectangle on the plan. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface PlacedOpening extends Omit<Opening, 'at' | 'hinge'> {
  rect: Rect;
  /** True when the wall runs left to right on the plan. */
  horizontal: boolean;
  hinge: Point;
  /** Where the free edge of a door leaf is when shut, and when open. */
  shut: Point;
  ajar: Point;
}

export interface WallParts {
  solid: Rect[];
  openings: PlacedOpening[];
  /** The whole wall, openings included. */
  full: Rect;
}

const THICKNESS: Record<Wall['kind'], number> = { outside: 0.2, inside: 0.1, railing: 0.06 };

export const isWindow = (opening: Pick<Opening, 'kind'>): boolean =>
  opening.kind === 'casement' || opening.kind === 'bay' || opening.kind === 'sliding';

export const isHorizontal = (wall: Wall): boolean => wall.from[1] === wall.to[1];

/** Splits a wall into solid runs and openings. Outside walls overlap at the corners. */
export function wallParts(wall: Wall): WallParts {
  const horizontal = isHorizontal(wall);
  const [x0, y0] = wall.from;
  const thickness = THICKNESS[wall.kind];
  const length = horizontal ? wall.to[0] - x0 : wall.to[1] - y0;
  const overlap = wall.kind === 'outside' ? thickness / 2 : 0;

  const run = (start: number, end: number): Rect =>
    horizontal
      ? { x: x0 + start, y: y0 - thickness / 2, width: end - start, depth: thickness }
      : { x: x0 - thickness / 2, y: y0 + start, width: thickness, depth: end - start };
  const at = (along: number, across: number): Point =>
    horizontal ? [x0 + along, y0 + across] : [x0 + across, y0 + along];

  const solid: Rect[] = [];
  const openings: PlacedOpening[] = [];
  let cursor = -overlap;
  for (const opening of [...wall.openings].sort((a, b) => a.at - b.at)) {
    const start = opening.at;
    const end = opening.at + opening.length;
    if (start > cursor) solid.push(run(cursor, start));
    const hingeAt = opening.hinge === 'end' ? end : start;
    const strikeAt = opening.hinge === 'end' ? start : end;
    openings.push({
      kind: opening.kind,
      length: opening.length,
      swing: opening.swing,
      rect: run(start, end),
      horizontal,
      hinge: at(hingeAt, 0),
      shut: at(strikeAt, 0),
      ajar: at(hingeAt, opening.swing * opening.length),
    });
    cursor = end;
  }
  solid.push(run(cursor, length + overlap));
  return { solid, openings, full: run(-overlap, length + overlap) };
}

export const centreOf = (rect: Rect): Point => [rect.x + rect.width / 2, rect.y + rect.depth / 2];

/** Bay windows step out by this much, away from the home. */
export const BAY_DEPTH = 0.55;

/** -1 when a bay in this wall steps up or left, 1 when it steps down or right. */
export const bayDirection = (wall: Wall): 1 | -1 =>
  (isHorizontal(wall) ? wall.from[1] : wall.from[0]) < 1 ? -1 : 1;

export const contains = (rect: Rect, [x, y]: Point, margin = 0): boolean =>
  x > rect.x - margin &&
  x < rect.x + rect.width + margin &&
  y > rect.y - margin &&
  y < rect.y + rect.depth + margin;
