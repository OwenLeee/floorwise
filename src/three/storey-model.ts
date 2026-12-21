import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  type Material,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type MeshLambertMaterialParameters,
} from 'three';
import type { Home, Room, RoomUse, Storey, Wall } from '../data/types';
import { type Finish, furnitureBoxes, STOREY_HEIGHT } from '../geometry/furniture';
import {
  BAY_DEPTH,
  bayDirection,
  isWindow,
  type PlacedOpening,
  type Rect,
  wallParts,
} from '../geometry/walls';
import { blend, ease, INK, lerp, WHITE } from './colour';
import { Solid } from './solid';

/** Walls are cut here when you look down on the model, and carry on to the ceiling inside. */
export const CUT_HEIGHT = 2.1;
const CEILING = 2.75;
/** Lines on the glass sit at this height, so the plan still shows its windows. */
const LINE_HEIGHT = 0.95;
/** How tall the walls stand when the lever is all the way down. Zero would flicker. */
export const FLAT = 0.03;
/**
 * Puts door swings above the flattened doors. On the floor, they would be lost in it. Any higher
 * and they would come through the floor of the storey above.
 */
const SWING_LIFT = 0.04;

type Vec3 = readonly [number, number, number];

/** How strongly each kind of floor is lightened from the home's paint. */
const FLOOR_TINT: Partial<Record<RoomUse, number>> = {
  living: 0.8,
  sleeping: 0.7,
  hall: 0.8,
  kitchen: 0.5,
  bathroom: 0.5,
  storage: 0.62,
};

/** Cuts holes out of a storey's floor area and returns the rectangles that are left. */
function floorWithHoles(storey: Storey, holes: readonly Room[]): Rect[] {
  let pieces: Rect[] = [{ x: 0, y: 0, width: storey.width, depth: storey.depth }];
  for (const hole of holes) {
    pieces = pieces.flatMap((piece) => {
      const [x, y, X, Y] = [piece.x, piece.y, piece.x + piece.width, piece.y + piece.depth];
      const left = Math.max(x, hole.x);
      const right = Math.min(X, hole.x + hole.width);
      const top = Math.max(y, hole.y);
      const bottom = Math.min(Y, hole.y + hole.depth);
      if (left >= right || top >= bottom) return [piece];
      return [
        [x, y, X, top],
        [x, bottom, X, Y],
        [x, top, left, bottom],
        [right, top, X, bottom],
      ]
        .map(([a = 0, b = 0, c = 0, d = 0]) => ({ x: a, y: b, width: c - a, depth: d - b }))
        .filter((rect) => rect.width > 0.01 && rect.depth > 0.01);
    });
  }
  return pieces;
}

const isOpenAbove = (room: Room): boolean => room.use === 'void' || room.use === 'stairwell';

/** Windows start lower in Vancouver than in Hong Kong. */
function sillHeight(opening: PlacedOpening, home: Home): number {
  if (opening.kind === 'bay') return 0.5;
  if (opening.kind === 'sliding') return 0.05;
  if (opening.length < 1) return 1.15;
  return home.city === 'vancouver' ? 0.4 : 0.9;
}

function paneWidth(opening: PlacedOpening, home: Home): number {
  if (opening.kind === 'sliding') return 1.1;
  return home.city === 'vancouver' ? 1.15 : 0.8;
}

class LineSet {
  private readonly points: number[] = [];
  add(a: Vec3, b: Vec3): void {
    this.points.push(...a, ...b);
  }
  loop(corners: readonly (readonly [number, number])[], height: number): void {
    corners.forEach(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % corners.length] ?? [x, z];
      this.add([x, height, z], [nx, height, nz]);
    });
  }
  toLines(material: LineBasicMaterial): LineSegments {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    return new LineSegments(geometry, material);
  }
}

const cornersOf = ({ x, y, width, depth }: Rect) =>
  [
    [x, y],
    [x + width, y],
    [x + width, y + depth],
    [x, y + depth],
  ] as const;

/** One storey: floor, walls up to the cut, walls above it, furniture and ceiling. */
export class StoreyModel {
  readonly root = new Group();
  private readonly lowWalls = new Group();
  private readonly cut = new Group();
  private readonly highWalls = new Group();
  private readonly furniture = new Group();
  private readonly planLines = new Group();
  private readonly doorSwings = new Group();
  private readonly insideOnly = new Group();
  private readonly frontDoorLeaf = new Group();
  private readonly lineMaterial = new LineBasicMaterial({ color: INK, transparent: true });
  private readonly edgeMaterial = new LineBasicMaterial({
    color: INK,
    transparent: true,
    opacity: 0.55,
  });
  private readonly glassMaterial: MeshBasicMaterial;
  /** What everything solid is made of. */
  private readonly solidMaterials: readonly Material[];
  /** Materials that glow a little in the evening, with their full strength. */
  private readonly warmed: [MeshLambertMaterial, number][] = [];

  private readonly walls = new Solid();
  private readonly cutLine = new Solid();
  private readonly railTops = new Solid();
  private readonly glass = new Solid();
  private readonly upper = new Solid();
  private readonly openDoor = new Solid();
  private readonly shutDoor = new Solid();
  private readonly lines = new LineSet();
  private readonly swings = new LineSet();

  constructor(
    private readonly home: Home,
    private readonly storey: Storey,
    private readonly index: number,
    private readonly evening: boolean,
  ) {
    const { paint } = home;
    this.glassMaterial = new MeshBasicMaterial({
      color: evening ? '#ffd68a' : WHITE,
      transparent: true,
      opacity: evening ? 0.8 : 0.35,
      depthWrite: false,
      side: DoubleSide,
    });
    const materials: Record<Finish, Material> = {
      card: this.lit(WHITE),
      fabric: this.lit(blend(paint, WHITE, 0.25)),
      dark: new MeshLambertMaterial({ color: INK }),
      pale: this.lit(blend(paint, WHITE, 0.62)),
      glass: this.glassMaterial,
    };
    this.solidMaterials = [materials.card, materials.fabric, materials.dark, materials.pale];

    this.addFloors(materials);
    for (const wall of storey.walls) this.addWall(wall);
    this.addBalconies(materials);
    this.addFurniture(materials);

    const flat = { cast: false, receive: false };
    const ink = new MeshBasicMaterial({ color: INK });
    this.cut.add(this.cutLine.toMesh(ink, flat));
    this.lowWalls.add(
      this.walls.toMesh(materials.card),
      this.cut,
      this.railTops.toMesh(ink, flat),
      this.glass.toMesh(this.glassMaterial, flat),
    );
    this.highWalls.add(this.upper.toMesh(materials.card, { cast: false }));
    this.planLines.add(this.lines.toLines(this.lineMaterial));
    this.doorSwings.add(this.swings.toLines(this.lineMaterial));
    this.insideOnly.add(this.shutDoor.toMesh(materials.fabric, { cast: false }));
    this.frontDoorLeaf.add(this.openDoor.toMesh(materials.card));
    this.root.add(
      this.lowWalls,
      this.highWalls,
      this.furniture,
      this.planLines,
      this.doorSwings,
      this.insideOnly,
      this.frontDoorLeaf,
    );
  }

  /** A matt material that warms up in the evening. */
  private lit(colour: Color | string, glow = 0.1): MeshLambertMaterial {
    const options: MeshLambertMaterialParameters = { color: colour };
    if (this.evening) {
      options.emissive = new Color('#ffb765');
      options.emissiveIntensity = glow;
    }
    const material = new MeshLambertMaterial(options);
    if (this.evening) this.warmed.push([material, glow]);
    return material;
  }

  private addFloors(materials: Record<Finish, Material>): void {
    const { storey, home, index } = this;
    const slab = new Solid();
    const holes = index > 0 ? storey.rooms.filter(isOpenAbove) : [];
    if (holes.length === 0) {
      slab.box(-0.1, -0.16, -0.1, storey.width + 0.2, 0.15, storey.depth + 0.2);
    } else {
      for (const { x, y, width, depth } of floorWithHoles(storey, holes)) {
        slab.box(x - 0.02, -0.16, y - 0.02, width + 0.04, 0.15, depth + 0.04);
      }
    }
    this.root.add(slab.toMesh(materials.card));

    const ceiling = new Solid();
    const openAbove = home.plan.storeys[index + 1]?.rooms.filter(isOpenAbove) ?? [];
    for (const { x, y, width, depth } of floorWithHoles(storey, openAbove)) {
      const h = CEILING - 0.005;
      const [X, Y] = [x + width, y + depth];
      ceiling.face(
        [
          [x, h, y],
          [X, h, y],
          [X, h, Y],
          [x, h, Y],
        ],
        [0, -1, 0],
      );
    }
    const ceilingMaterial = new MeshBasicMaterial({
      color: this.evening ? blend(home.paint, '#3b2c46', 0.45) : home.paint,
      side: DoubleSide,
    });
    this.insideOnly.add(ceiling.toMesh(ceilingMaterial, { cast: false, receive: false }));

    for (const [use, tint] of Object.entries(FLOOR_TINT)) {
      const floor = new Solid();
      for (const room of storey.rooms) {
        if (room.use !== use) continue;
        const { x, y } = room;
        const [X, Y] = [x + room.width, y + room.depth];
        const h = 0.001;
        floor.face(
          [
            [x, h, y],
            [x, h, Y],
            [X, h, Y],
            [X, h, y],
          ],
          [0, 1, 0],
        );
      }
      this.root.add(floor.toMesh(this.lit(blend(home.paint, WHITE, tint), 0.16), { cast: false }));
    }
  }

  private addWall(wall: Wall): void {
    const { solid, openings, full } = wallParts(wall);
    if (wall.kind === 'railing') {
      const rail = solid[0];
      if (rail) this.addRailing(rail, 0.04, 0.96);
      return;
    }
    for (const run of solid) {
      this.walls.box(run.x, 0, run.y, run.width, CUT_HEIGHT, run.depth, this.cutLine);
    }
    this.upper.box(full.x, CUT_HEIGHT, full.y, full.width, CEILING - CUT_HEIGHT, full.depth);
    for (const opening of openings) {
      if (isWindow(opening)) this.addWindow(wall, opening);
      else if (opening.kind === 'door') this.addDoor(wall, opening);
    }
  }

  private addRailing({ x, y, width, depth }: Rect, base: number, height: number): void {
    this.glass.box(x, base, y, width, height, depth);
    this.walls.box(x - 0.01, 1, y - 0.01, width + 0.02, 0.05, depth + 0.02, this.railTops);
  }

  private addWindow(wall: Wall, opening: PlacedOpening): void {
    const { rect, horizontal, length, kind } = opening;
    const { x, y: z, width, depth } = rect;
    const sill = sillHeight(opening, this.home);
    const glassHeight = CUT_HEIGHT - sill;
    const out = kind === 'bay' ? bayDirection(wall) * BAY_DEPTH : 0;
    const midX = x + width / 2;
    const midZ = z + depth / 2;

    this.walls.box(x, 0, z, width, sill, depth);
    if (kind === 'bay') this.addBay(opening, out, sill, glassHeight);

    if (horizontal) this.glass.box(x, sill, midZ - 0.01 + out, width, glassHeight, 0.02);
    else this.glass.box(midX - 0.01 + out, sill, z, 0.02, glassHeight, depth);

    const panes = Math.max(1, Math.round(length / paneWidth(opening, this.home)));
    const bar = 0.045;
    for (let i = 0; i <= panes; i++) {
      const along = (i / panes) * (length - bar);
      this.walls.box(
        horizontal ? x + along : midX - bar / 2 + out,
        sill,
        horizontal ? midZ - bar / 2 + out : z + along,
        bar,
        glassHeight,
        bar,
      );
    }

    this.lines.loop(cornersOf(rect), LINE_HEIGHT);
    if (horizontal) {
      this.lines.add([x, LINE_HEIGHT, midZ + out], [x + width, LINE_HEIGHT, midZ + out]);
    } else {
      this.lines.add([midX + out, LINE_HEIGHT, z], [midX + out, LINE_HEIGHT, z + depth]);
    }
  }

  /** The box that a bay window stands in, outside the wall. */
  private addBay(opening: PlacedOpening, out: number, sill: number, glassHeight: number): void {
    const { rect, horizontal, length } = opening;
    const midX = rect.x + rect.width / 2;
    const midZ = rect.y + rect.depth / 2;
    const bay: Rect = horizontal
      ? {
          x: rect.x - 0.06,
          y: Math.min(midZ, midZ + out),
          width: rect.width + 0.12,
          depth: BAY_DEPTH,
        }
      : {
          x: Math.min(midX, midX + out),
          y: rect.y - 0.06,
          width: BAY_DEPTH,
          depth: rect.depth + 0.12,
        };
    this.walls.box(bay.x, 0.28, bay.y, bay.width, 0.22, bay.depth);
    this.upper.box(bay.x, CUT_HEIGHT, bay.y, bay.width, 0.14, bay.depth);
    for (const end of [0, length - 0.02]) {
      if (horizontal) this.glass.box(rect.x + end, sill, bay.y, 0.02, glassHeight, BAY_DEPTH);
      else this.glass.box(bay.x, sill, rect.y + end, BAY_DEPTH, glassHeight, 0.02);
    }
    this.lines.loop(cornersOf(bay), LINE_HEIGHT);
  }

  private addDoor(wall: Wall, opening: PlacedOpening): void {
    const { hinge, ajar, shut, length, rect, horizontal } = opening;
    const steps = 14;
    const swingPoint = (step: number): Vec3 => {
      const angle = ((step / steps) * Math.PI) / 2;
      const mix = (axis: 0 | 1) =>
        hinge[axis] +
        (ajar[axis] - hinge[axis]) * Math.cos(angle) +
        (shut[axis] - hinge[axis]) * Math.sin(angle);
      return [mix(0), 0.03, mix(1)];
    };
    for (let i = 0; i < steps; i++) this.swings.add(swingPoint(i), swingPoint(i + 1));
    // The leaf itself. In the model this line is inside the door.
    this.swings.add([hinge[0], 0.03, hinge[1]], [ajar[0], 0.03, ajar[1]]);

    const isFrontDoor = wall.kind === 'outside';
    if (isFrontDoor) {
      // Inside a room the front door is shut, or you would see the skyline through the hallway.
      if (horizontal) {
        this.shutDoor.box(rect.x, 0, rect.y + rect.depth / 2 - 0.03, rect.width, 2.1, 0.06);
      } else {
        this.shutDoor.box(rect.x + rect.width / 2 - 0.03, 0, rect.y, 0.06, 2.1, rect.depth);
      }
    }
    const leafRunsAcross = ajar[0] !== hinge[0];
    const leaf = isFrontDoor ? this.openDoor : this.walls;
    leaf.box(
      Math.min(hinge[0], ajar[0]) - (leafRunsAcross ? 0 : 0.02),
      0,
      Math.min(hinge[1], ajar[1]) - (leafRunsAcross ? 0.02 : 0),
      leafRunsAcross ? length : 0.04,
      2.03,
      leafRunsAcross ? 0.04 : length,
    );
  }

  private addBalconies(materials: Record<Finish, Material>): void {
    if (this.index > 0) return;
    const decks = new Solid();
    for (const balcony of this.storey.balconies ?? []) {
      const { x, y, width, depth } = balcony;
      const atTop = y < 0;
      decks.box(x, -0.16, y, width, 0.13, depth);
      const isPorch = atTop && this.home.surroundings === 'garden';
      if (this.home.storey === 1 && !isPorch) continue;
      this.addRailing({ x, y, width: 0.05, depth }, 0, 1);
      this.addRailing({ x: x + width - 0.05, y, width: 0.05, depth }, 0, 1);
      this.addRailing({ x, y: atTop ? y : y + depth - 0.05, width, depth: 0.05 }, 0, 1);
    }
    this.root.add(decks.toMesh(materials.pale, { cast: false }));
  }

  private addFurniture(materials: Record<Finish, Material>): void {
    const solids: Record<Finish, Solid> = {
      card: new Solid(),
      fabric: new Solid(),
      dark: new Solid(),
      pale: new Solid(),
      glass: new Solid(),
    };
    const edges = new LineSet();
    for (const piece of this.storey.furniture) {
      if (piece.kind === 'stairs') {
        // Stairs belong to the building, so they stay when the furniture is hidden.
        for (const b of furnitureBoxes(piece)) {
          this.walls.box(b.x, b.y, b.z, b.width, b.height, b.depth);
          // On top of each step. Any lower and the steps would hide them, even in the flat plan.
          const corners = cornersOf({ x: b.x, y: b.z, width: b.width, depth: b.depth });
          this.lines.loop(corners, b.y + b.height);
        }
        continue;
      }
      for (const b of furnitureBoxes(piece)) {
        solids[b.finish].box(b.x, b.y, b.z, b.width, b.height, b.depth);
        if (b.width <= 0.08 && b.depth <= 0.08) continue;
        const corners = cornersOf({ x: b.x, y: b.z, width: b.width, depth: b.depth });
        edges.loop(corners, b.y);
        edges.loop(corners, b.y + b.height);
        for (const [x, z] of corners) edges.add([x, b.y, z], [x, b.y + b.height, z]);
      }
    }
    for (const finish of Object.keys(solids) as Finish[]) {
      const opaque = finish !== 'glass';
      this.furniture.add(
        solids[finish].toMesh(materials[finish], { cast: opaque, receive: opaque }),
      );
    }
    this.furniture.add(edges.toLines(this.edgeMaterial));
  }

  /**
   * Raises the walls. `raised` runs from 0 (plan) to 1 (model), `level` is this storey's place
   * relative to the one on show.
   */
  poseFromAbove(raised: number, level: number): void {
    const amount = ease(raised);
    const height = lerp(FLAT, 1, amount);
    this.root.visible = level <= 0;
    this.root.position.y = level * STOREY_HEIGHT * height;
    for (const group of [
      this.lowWalls,
      this.furniture,
      this.highWalls,
      this.planLines,
      this.frontDoorLeaf,
    ]) {
      group.scale.y = height;
    }
    this.doorSwings.position.y = lerp(SWING_LIFT, 0, amount);
    this.doorSwings.visible = true;
    this.showHighWalls(level < 0);
    // Straight from above, the sides of things are a hair wide, and a graphics card can place them
    // too near and draw them through whatever is on top. This moves only such steep faces back.
    for (const material of this.solidMaterials) {
      material.polygonOffset = raised === 0;
      material.polygonOffsetFactor = 2;
    }
    this.planLines.visible = true;
    this.frontDoorLeaf.visible = true;
    this.insideOnly.visible = false;
    this.lineMaterial.opacity = 1 - 0.75 * amount;
    this.edgeMaterial.opacity = lerp(0.8, 0.22, amount);
    this.glassMaterial.opacity = this.evening ? 0.8 : 0.35;
    this.setWarmth(1);
  }

  /** Full height, ceiling on, front door shut. */
  poseFromInside(level: number): void {
    this.root.visible = true;
    this.root.position.y = level * STOREY_HEIGHT;
    this.lowWalls.scale.y = 1;
    this.furniture.scale.y = 1;
    this.highWalls.scale.y = 1;
    this.showHighWalls(true);
    this.insideOnly.visible = true;
    this.planLines.visible = false;
    this.doorSwings.visible = false;
    this.frontDoorLeaf.visible = false;
    this.edgeMaterial.opacity = 0.22;
    this.glassMaterial.opacity = this.evening ? 0.04 : 0.1;
    this.setWarmth(0);
  }

  showFurniture(visible: boolean): void {
    this.furniture.visible = visible;
  }

  /** Where the walls carry on, there is no cut, and its ink would show through the join. */
  private showHighWalls(visible: boolean): void {
    this.highWalls.visible = visible;
    this.cut.visible = !visible;
  }

  private setWarmth(amount: number): void {
    for (const [material, full] of this.warmed) material.emissiveIntensity = full * amount;
  }
}
