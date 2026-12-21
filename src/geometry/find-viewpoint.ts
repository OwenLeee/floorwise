import type { Point, Room, Storey, Viewpoint } from '../data/types';
import { furnitureBoxes } from './furniture';
import { centreOf, contains, isWindow, wallParts } from './walls';

/**
 * Finds the best place to stand in a room: it tries a grid of spots and directions and keeps the
 * one that sees the most of the room, with the best window in view.
 *
 * This takes seconds, so it never runs in the browser. `npm run viewpoints` writes the answers to
 * `src/data/viewpoints.json`, and a test fails if that file is out of date.
 */

const GRID = 0.13;
const TURN = Math.PI / 18;
const FULL_TURN = Math.PI * 2;
/** Rays that sample what one direction can see. */
const FAN = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
const LONGEST_RAY = 7;
/** Things taller than this block the view of someone standing. */
const EYE_BLOCKER = 1.15;

type Edges = readonly [left: number, top: number, right: number, bottom: number];
type Segment = readonly [Point, Point];
interface Target {
  at: Point;
  weight: number;
}

function distanceToSegment([x, y]: Point, [a, b]: Segment): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const along = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y);
}

const within = ([x, y]: Point, [left, top, right, bottom]: Edges, margin = 0): boolean =>
  x > left - margin && x < right + margin && y > top - margin && y < bottom + margin;

function sceneOf(storey: Storey, room: Room) {
  const blockers: Edges[] = [];
  for (const piece of storey.furniture) {
    for (const box of furnitureBoxes(piece)) {
      if (box.y + box.height > EYE_BLOCKER) {
        blockers.push([box.x, box.z, box.x + box.width, box.z + box.depth]);
      }
    }
  }
  const doors: Segment[] = [];
  const windows: Target[] = [];
  for (const wall of storey.walls) {
    const { solid, openings } = wallParts(wall);
    if (wall.kind === 'inside') {
      for (const r of solid) blockers.push([r.x, r.y, r.x + r.width, r.y + r.depth]);
    }
    for (const opening of openings) {
      if (opening.kind === 'door') doors.push([opening.hinge, opening.ajar]);
      const at = centreOf(opening.rect);
      if (isWindow(opening) && contains(room, at, 0.2)) {
        windows.push({ at, weight: Math.min(opening.length, 3) * (at[1] < 0.3 ? 1.5 : 1) });
      }
    }
  }
  const things = storey.furniture
    .filter(
      (piece) =>
        piece.x >= room.x - 0.1 &&
        piece.x + piece.width <= room.x + room.width + 0.1 &&
        piece.y >= room.y - 0.1 &&
        piece.y + piece.depth <= room.y + room.depth + 0.1,
    )
    .map((piece) => centreOf(piece));
  return { blockers, doors, windows, things };
}

export function findViewpoint(storey: Storey, room: Room): Viewpoint | undefined {
  const { blockers, doors, windows, things } = sceneOf(storey, room);

  const blocked = (point: Point) =>
    blockers.some((edges) => within(point, edges)) ||
    doors.some((door) => distanceToSegment(point, door) < 0.05);

  const ray = ([x, y]: Point, angle: number): number => {
    let reach = 0.1;
    for (; reach < LONGEST_RAY; reach += 0.08) {
      const point: Point = [x + Math.sin(angle) * reach, y + Math.cos(angle) * reach];
      if (!contains(room, point, -0.08) || blocked(point)) break;
    }
    return reach;
  };

  const sees = (eye: Point, angle: number, target: Point, tolerance: number): boolean => {
    const towards = Math.atan2(target[0] - eye[0], target[1] - eye[1]);
    const difference = Math.abs(towards - angle) % FULL_TURN;
    const distance = Math.hypot(target[0] - eye[0], target[1] - eye[1]);
    return (
      Math.min(difference, FULL_TURN - difference) < 0.42 &&
      ray(eye, towards) > distance - tolerance &&
      distance > 0.9
    );
  };

  const roomy = room.width * room.depth > 12;
  const canStand = (eye: Point): boolean =>
    !(
      (roomy && windows.some(({ at }) => Math.hypot(at[0] - eye[0], at[1] - eye[1]) < 1.9)) ||
      blockers.some((edges) => within(eye, edges, 0.25)) ||
      doors.some((door) => distanceToSegment(eye, door) < 0.3) ||
      storey.furniture.some((piece) => contains(piece, eye, 0.05))
    );

  const largest = Math.max(...windows.map((window) => window.weight));
  let best: { score: number; eye: Point; angle: number } | undefined;
  for (let x = room.x + 0.28; x < room.x + room.width - 0.25; x += GRID) {
    for (let y = room.y + 0.28; y < room.y + room.depth - 0.25; y += GRID) {
      const eye: Point = [x, y];
      if (!canStand(eye)) continue;
      for (let angle = 0; angle < FULL_TURN; angle += TURN) {
        const rays = FAN.map((offset) => ray(eye, angle + offset));
        const average = rays.reduce((sum, reach) => sum + Math.min(reach, 4), 0) / rays.length;
        let score = average + Math.min(...rays) * 1.2;
        for (const thing of things) if (sees(eye, angle, thing, 0.8)) score += 0.35;
        for (const { at, weight } of windows) {
          if (sees(eye, angle, at, 0.45)) {
            score += 2 + 3.5 * weight + (weight === largest ? 25 : 0);
          }
        }
        if (!best || score > best.score) best = { score, eye, angle };
      }
    }
  }
  if (!best) return undefined;

  const round = (value: number) => Number(value.toFixed(3));
  const window = windows.sort((a, b) => b.weight - a.weight)[0]?.at;
  return {
    stand: [round(best.eye[0]), round(best.eye[1])],
    lookAt: [round(best.eye[0] + Math.sin(best.angle)), round(best.eye[1] + Math.cos(best.angle))],
    ...(window && { window: [round(window[0]), round(window[1])] as const }),
  };
}

/** Halls, closets and stairwells are not places to stop and look round. */
export const isStandable = (room: Room): boolean =>
  room.use === 'living' ||
  room.use === 'sleeping' ||
  room.use === 'kitchen' ||
  room.use === 'bathroom';
