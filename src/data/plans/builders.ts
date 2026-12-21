import type { Furniture, FurnitureKind, Opening, Point, Room, RoomUse, Side, Wall } from '../types';

/** Short helpers, so that a plan reads as a list of measurements. */

const wall =
  (kind: Wall['kind']) =>
  (from: Point, to: Point, ...openings: Opening[]): Wall => ({ kind, from, to, openings });
export const outside = wall('outside');
export const inside = wall('inside');
export const railing = wall('railing');

const opening =
  (kind: Opening['kind']) =>
  (at: number, length: number): Opening => ({ kind, at, length, swing: 1, hinge: 'start' });
export const casement = opening('casement');
export const bay = opening('bay');
export const sliding = opening('sliding');
export const gap = opening('gap');

export const door = (
  at: number,
  length: number,
  { swing = 1, hinge = 'start' }: Partial<Pick<Opening, 'swing' | 'hinge'>> = {},
): Opening => ({ kind: 'door', at, length, swing, hinge });

export const room = (
  name: string,
  use: RoomUse,
  x: number,
  y: number,
  width: number,
  depth: number,
  viewpoint?: Room['viewpoint'],
): Room => ({ name, use, x, y, width, depth, ...(viewpoint && { viewpoint }) });

export const item = (
  kind: FurnitureKind,
  x: number,
  y: number,
  width: number,
  depth: number,
  back: Side = 'north',
): Furniture => ({ kind, x, y, width, depth, back });
