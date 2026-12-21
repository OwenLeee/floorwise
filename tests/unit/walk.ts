import type { Home, Point, Room, Storey } from '../../src/data/types';
import { centreOf, contains, type Rect, wallParts } from '../../src/geometry/walls';

const STEP = 0.05;
/** Half the width of someone who turns their shoulders a little. */
const BODY = 0.2;

const key = (x: number, y: number) => `${x},${y}`;

/** Everything someone can walk to on one storey, on a fine grid. */
class Floor {
  private readonly reached = new Set<string>();
  private readonly blocks: Rect[];

  constructor(
    private readonly storey: Storey,
    starts: readonly Point[],
  ) {
    this.blocks = [
      ...storey.walls.flatMap((wall) => wallParts(wall).solid),
      ...storey.walls.flatMap((wall) =>
        wall.kind === 'outside' ? wallParts(wall).openings.map(({ rect }) => rect) : [],
      ),
      ...storey.furniture,
      ...storey.rooms.filter(({ use }) => use === 'void'),
    ];
    const queue = starts
      .map(([x, y]) => [Math.round(x / STEP), Math.round(y / STEP)] as const)
      .filter(([x, y]) => this.isFree(x, y));
    for (const [x, y] of queue) this.reached.add(key(x, y));
    for (let cell = queue.pop(); cell; cell = queue.pop()) {
      const [x, y] = cell;
      for (const next of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ] as const) {
        if (this.reached.has(key(...next)) || !this.isFree(...next)) continue;
        this.reached.add(key(...next));
        queue.push(next);
      }
    }
  }

  private isFree(column: number, row: number): boolean {
    const at: Point = [column * STEP, row * STEP];
    const inside: Rect = { x: 0, y: 0, width: this.storey.width, depth: this.storey.depth };
    return contains(inside, at) && !this.blocks.some((block) => contains(block, at, BODY - 0.001));
  }

  /** Can someone get to a place inside this rectangle? */
  reaches(rect: Rect): boolean {
    return [...this.reached].some((cell) => {
      const [x = 0, y = 0] = cell.split(',').map(Number);
      return contains(rect, [x * STEP, y * STEP]);
    });
  }
  /** A closet can be full to the front, so it is enough to stand at its opening. */
  opensOnto(room: Room): boolean {
    if (room.use !== 'storage') return false;
    return this.storey.walls
      .flatMap((wall) => wallParts(wall).openings)
      .filter(({ kind }) => kind === 'gap' || kind === 'door')
      .map(({ rect }) => centreOf(rect))
      .some((centre) => contains(room, centre, 0.1) && this.reachesPoint(centre));
  }
  /** Can someone get to within arm's reach of this point? */
  reachesPoint([x, y]: Point): boolean {
    return this.reaches({ x: x - 0.25, y: y - 0.25, width: 0.5, depth: 0.5 });
  }
}

/** A strip of floor at the foot (or head) of the stairs. */
function endOfStairs(storey: Storey, end: 'foot' | 'head'): Rect | undefined {
  const stairs = storey.furniture.find(({ kind }) => kind === 'stairs');
  if (!stairs) return undefined;
  const { x, y, width, depth, back } = stairs;
  const strip = 0.6;
  // Stairs climb towards their back.
  const goesNorth = (back === 'north') === (end === 'head');
  if (back === 'north' || back === 'south') {
    return { x, y: goesNorth ? y - strip : y + depth, width, depth: strip };
  }
  const goesWest = (back === 'west') === (end === 'head');
  return { x: goesWest ? x - strip : x + width, y, width: strip, depth };
}

/** Walks in through the front door and up any stairs. */
export function walkThrough(home: Home): Floor[] {
  const [ground, ...upper] = home.plan.storeys;
  if (!ground) return [];
  const entrances = ground.walls
    .filter((wall) => wall.kind === 'outside')
    .flatMap((wall) => wallParts(wall).openings)
    .filter(({ kind }) => kind === 'door')
    .flatMap(({ rect, horizontal }): Point[] => {
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.depth / 2;
      return [-0.35, 0.35].map((step) => (horizontal ? [x, y + step] : [x + step, y]));
    });
  const floors = [new Floor(ground, entrances)];
  const foot = endOfStairs(ground, 'foot');
  const head = endOfStairs(ground, 'head');
  for (const storey of upper) {
    const canClimb = foot !== undefined && floors.at(-1)?.reaches(foot);
    const landing: Point[] = [];
    if (canClimb && head) {
      for (let x = head.x; x <= head.x + head.width; x += STEP) {
        for (let y = head.y; y <= head.y + head.depth; y += STEP) landing.push([x, y]);
      }
    }
    floors.push(new Floor(storey, landing));
  }
  return floors;
}
