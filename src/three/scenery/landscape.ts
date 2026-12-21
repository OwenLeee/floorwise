import { Color, Group } from 'three';
import { surroundings } from '../../data/surroundings';
import type {
  Boats,
  Cranes,
  Feature,
  Hills,
  Home,
  Range,
  River,
  Street,
  Terrace,
  Towers,
  TreeLine,
  TreeScatter,
  Water,
} from '../../data/types';
import { sweep } from '../../geometry/windows';
import { blend, INK } from '../colour';
import { LAMPLIGHT } from './palettes';
import { Paper, type Vec3 } from './paper';
import { Dice } from './random';

type Place = readonly [x: number, z: number];

/**
 * Says whether a spot in the landscape may be used, so that nothing stands behind page text.
 * `dx` and `dz` run from the middle of the home; `halfWidth` and `halfDepth` are its half sizes.
 */
export type Keep = (dx: number, dz: number, halfWidth: number, halfDepth: number) => boolean;

/** Roads lie this far above the water, or the two would flicker when the model is pressed flat. */
const WATER_LEVEL = 0.012;
const ROAD_LEVEL = 0.04;

/** Nothing stands further from the walls than this, in model metres. */
const OUTER_EDGE = 4.9;

/**
 * Real distances run from 10 to 860 metres. The landscape round the model is a few metres wide,
 * so distance is squeezed on a logarithmic scale and heights are shortened to match.
 */
const squeeze = (metres: number): number =>
  0.95 + 3.7 * Math.min(1, Math.max(0, Math.log(metres / 10) / Math.log(86)));

/**
 * The small landscape that a model stands in. It reads the same surroundings as the window view.
 * Everything is a shade of the home's paint, so text on top of it stays easy to read.
 */
class LandscapeBuilder {
  private readonly paper = new Paper();
  private readonly lamps = new Paper();
  private readonly dice: Dice;
  private readonly base: Color;
  private readonly centre: Place;
  private readonly halfWidth: number;
  private readonly halfDepth: number;

  constructor(
    private readonly home: Home,
    private readonly evening: boolean,
    private readonly keep: Keep,
  ) {
    const ground = home.plan.storeys[0];
    const balconies = ground?.balconies ?? [];
    const left = Math.min(0, ...balconies.map((b) => b.x));
    const top = Math.min(0, ...balconies.map((b) => b.y));
    const right = Math.max(ground?.width ?? 0, ...balconies.map((b) => b.x + b.width));
    const bottom = Math.max(ground?.depth ?? 0, ...balconies.map((b) => b.y + b.depth));
    this.centre = [(left + right) / 2, (top + bottom) / 2];
    this.halfWidth = (right - left) / 2;
    this.halfDepth = (bottom - top) / 2;
    this.dice = new Dice(home.scenerySeed, 3, 99);
    this.base = evening ? blend(home.paint, INK, 0.78) : new Color(home.paint);
  }

  build(): Group {
    for (const feature of surroundings[this.home.surroundings]) this.draw(feature);
    const group = new Group();
    if (!this.paper.isEmpty) group.add(this.paper.toMesh());
    if (!this.lamps.isEmpty) group.add(this.lamps.toMesh());
    return group;
  }

  private draw(feature: Feature): void {
    switch (feature.kind) {
      case 'water':
        this.water(feature);
        break;
      case 'river':
      case 'street':
        this.road(feature);
        break;
      case 'towers':
        this.towers(feature);
        break;
      case 'terrace':
        this.terrace(feature);
        break;
      case 'hills':
        this.hills(feature);
        break;
      case 'trees':
        this.trees(feature);
        break;
      case 'boats':
        this.boats(feature);
        break;
      case 'cranes':
        this.cranes(feature);
        break;
    }
  }

  // ------------------------------------------------------------- shared tools

  private lighter(amount: number): Color {
    return this.base.clone().lerp(new Color(this.evening ? this.home.paint : '#ffffff'), amount);
  }
  private darker(amount: number): Color {
    return this.base.clone().lerp(new Color(INK), amount);
  }

  private direction(bearing: number): Place {
    const angle = ((bearing - this.home.topFaces) * Math.PI) / 180;
    return [Math.sin(angle), -Math.cos(angle)];
  }
  /** Distance from the middle of the home to its edge in one direction. */
  private edge([dx, dz]: Place): number {
    return Math.min(
      this.halfWidth / Math.max(1e-6, Math.abs(dx)),
      this.halfDepth / Math.max(1e-6, Math.abs(dz)),
    );
  }
  /** A place `gap` metres out from the walls. */
  private at(bearing: number, gap: number): Place {
    const step = this.direction(bearing);
    const reach = this.edge(step) + gap;
    return [this.centre[0] + step[0] * reach, this.centre[1] + step[1] * reach];
  }
  private alongLine(bearing: number, gap: number, along: number): Place {
    const step = this.direction(bearing);
    const reach = this.edge(step) + gap;
    return [
      this.centre[0] + step[0] * reach - step[1] * along,
      this.centre[1] + step[1] * reach + step[0] * along,
    ];
  }
  private allowed([x, z]: Place): boolean {
    return this.keep(x - this.centre[0], z - this.centre[1], this.halfWidth, this.halfDepth);
  }
  private footprint([x, z]: Place, turn: number): (u: number, v: number, height: number) => Vec3 {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return (u, v, height) => [x + u * cos - v * sin, height, z + u * sin + v * cos];
  }

  private block(place: Place, w: number, d: number, h: number, turn: number, shine = 0): void {
    if (!this.allowed(place)) return;
    const { dice, paper } = this;
    const point = this.footprint(place, turn);
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ] as const;
    corners.forEach(([u, v], i) => {
      const [nextU, nextV] = corners[(i + 1) % 4] ?? [u, v];
      const facesLight = (nextV - v) * Math.cos(turn) + (nextU - u) * Math.sin(turn) < 0;
      paper.quad(
        point(u, v, 0),
        point(nextU, nextV, 0),
        point(nextU, nextV, h),
        point(u, v, h),
        facesLight ? this.lighter(0.12) : this.darker(0.1),
      );
    });
    paper.quad(
      point(-w / 2, -d / 2, h),
      point(w / 2, -d / 2, h),
      point(w / 2, d / 2, h),
      point(-w / 2, d / 2, h),
      this.lighter(0.32 + shine),
    );
    if (!this.evening) return;
    for (let i = 0; i < 4; i++) {
      if (dice.roll() >= 0.75) continue;
      const u = (dice.roll() - 0.5) * w * 0.6;
      const y = h * (0.2 + 0.6 * dice.roll());
      for (const side of [-1, 1]) {
        const v = side * (d / 2 + 0.006);
        this.lamps.quad(
          point(u - 0.03, v, y),
          point(u + 0.03, v, y),
          point(u + 0.03, v, y + 0.07),
          point(u - 0.03, v, y + 0.07),
          new Color(LAMPLIGHT),
        );
      }
    }
  }

  /** How far out something in a range of distances stands. */
  private squeezedIn(distance: Range): number {
    return squeeze(this.dice.between(distance));
  }
  private bearingIn(sector: Range): number {
    return sector[0] + sweep(sector) * this.dice.roll();
  }

  // ----------------------------------------------------------------- features

  private water({ sector, distance }: Water): void {
    const near = squeeze(distance[0]);
    const far = Math.min(OUTER_EDGE, squeeze(Math.min(900, distance[1])));
    const colour = this.lighter(this.evening ? 0.16 : 0.34);
    const steps = 36;
    const point = (bearing: number, gap: number): Vec3 => {
      const [x, z] = this.at(bearing, gap);
      return [x, WATER_LEVEL, z];
    };
    for (let i = 0; i < steps; i++) {
      const from = sector[0] + (sweep(sector) * i) / steps;
      const to = sector[0] + (sweep(sector) * (i + 1)) / steps;
      if (!this.allowed(this.at((from + to) / 2, (near + far) / 2))) continue;
      this.paper.quad(point(from, near), point(to, near), point(to, far), point(from, far), colour);
    }
  }

  private road(line: River | Street): void {
    const { bearing } = line;
    const gap = squeeze(line.distance);
    const width = line.kind === 'river' ? 0.75 : 0.55;
    const colour = line.kind === 'river' ? this.lighter(0.34) : this.darker(0.14);
    const piece = 0.6;
    const flat = ([x, z]: Place): Vec3 => [x, ROAD_LEVEL, z];
    for (let i = -14; i < 14; i++) {
      const start = i * piece;
      const a = this.alongLine(bearing, gap, start);
      const b = this.alongLine(bearing, gap, start + piece);
      const c = this.alongLine(bearing, gap + width, start + piece);
      const d = this.alongLine(bearing, gap + width, start);
      if (!this.allowed([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2])) continue;
      this.paper.quad(flat(a), flat(b), flat(c), flat(d), colour);
    }
    if (line.kind === 'river') return;
    const turn = this.streetTurn(bearing);
    const vehicle = line.tram ? { length: 0.52, height: 0.27 } : { length: 0.3, height: 0.12 };
    for (const along of line.tram ? [-2.4, 1.2, 3.4] : [-2.9, -0.4, 2.3]) {
      this.block(
        this.alongLine(bearing, gap + width * 0.45, along),
        vehicle.length,
        0.13,
        vehicle.height,
        turn,
        0.5,
      );
    }
  }

  private streetTurn(bearing: number): number {
    const [dx, dz] = this.direction(bearing);
    return Math.atan2(dx, -dz);
  }

  private towers({ sector, distance, height, count, crossPlan }: Towers): void {
    const { dice } = this;
    const placed: { place: Place; width: number }[] = [];
    for (let tries = 0; placed.length < Math.min(count, 26) && tries < 200; tries++) {
      const metres = dice.between(distance);
      const bearing = this.bearingIn(sector);
      const width = 0.34 + 0.3 * dice.roll();
      const gap = squeeze(metres) + dice.roll() * 0.35;
      const place = this.at(bearing, gap);
      const clash = placed.some(
        (other) =>
          Math.hypot(other.place[0] - place[0], other.place[1] - place[1]) <
          (other.width + width) * 0.62,
      );
      if (clash) continue;
      placed.push({ place, width });
      // Low near the walls, so that nothing hides the model.
      const tall = Math.min(0.22 + dice.between(height) / 105, Math.max(0.25, gap * 0.62));
      const turn = dice.roll() < 0.5 ? 0 : 0.4;
      if (crossPlan) {
        this.block(place, width, width * 0.4, tall, turn);
        this.block(place, width * 0.4, width, tall, turn);
      } else {
        this.block(place, width, width * 0.8, tall, turn);
      }
    }
  }

  private terrace({ bearing, distance, height, gable, gap = 0 }: Terrace): void {
    const turn = this.streetTurn(bearing);
    const out = squeeze(distance) + 0.42;
    for (let along = -4.2; along < 4.2; ) {
      const width = gable ? 0.55 : 0.4 + 0.35 * this.dice.roll();
      const place = this.alongLine(bearing, out, along + width / 2);
      const tall = Math.min(out * 0.55, 0.24 + this.dice.between(height) / (gable ? 22 : 32));
      if (gable && this.allowed(place)) this.house(place, width, tall, turn);
      else this.block(place, width, 0.6, tall, turn);
      along += width + (gap ? 0.28 : 0.03);
    }
  }

  private house(place: Place, width: number, height: number, turn: number): void {
    this.block(place, width, 0.6, height * 0.7, turn);
    const point = this.footprint(place, turn);
    const side = width / 2 + 0.05;
    for (const s of [-1, 1]) {
      this.paper.quad(
        point(s * side, -0.34, height * 0.68),
        point(0, -0.34, height * 1.25),
        point(0, 0.34, height * 1.25),
        point(s * side, 0.34, height * 0.68),
        s < 0 ? this.lighter(0.36) : this.darker(0.06),
      );
      this.paper.triangle(
        [
          point(-width / 2, s * 0.3, height * 0.68),
          point(width / 2, s * 0.3, height * 0.68),
          point(0, s * 0.3, height * 1.2),
        ],
        this.lighter(0.12),
      );
    }
  }

  private hills({ sector, distance, height, cover }: Hills): void {
    const steps = 26;
    const seed = this.dice.roll() * 50;
    const gap = Math.min(4.1, squeeze(distance) - 0.3);
    const depth = 1.5;
    const snowy = cover === 'snow';
    const peaks = Array.from({ length: steps + 1 }, (_, i) => {
      const bearing = sector[0] + (sweep(sector) * i) / steps;
      const noise =
        0.62 + 0.24 * Math.sin(bearing * 0.13 + seed) + 0.16 * Math.sin(bearing * 0.37 + seed);
      const fade = Math.min(1, 0.15 + Math.min(i, steps - i) / 4);
      const jag = snowy ? (i % 2 ? 1.35 : 0.72) : 1;
      return { bearing, height: (0.35 + height / 190) * noise * fade * jag };
    });
    type Peak = (typeof peaks)[number];
    const point = (peak: Peak, share: number, y: number): Vec3 => {
      const [x, z] = this.at(peak.bearing, gap + depth * share);
      return [x, y, z];
    };
    for (let i = 0; i < steps; i++) {
      const a = peaks[i];
      const b = peaks[i + 1];
      if (!a || !b) continue;
      const middle = this.at(a.bearing, gap + depth / 2);
      if (!this.allowed(middle) || !this.isBehindModel(middle)) continue;
      this.paper.quad(
        point(a, 0, 0),
        point(b, 0, 0),
        point(b, 0.5, b.height),
        point(a, 0.5, a.height),
        i % 2 ? this.lighter(0.12) : this.darker(0.06),
      );
      this.paper.quad(
        point(a, 0.5, a.height),
        point(b, 0.5, b.height),
        point(b, 1, 0),
        point(a, 1, 0),
        this.darker(0.1),
      );
      if (!snowy) continue;
      const [high, low] = i % 2 ? [a, b] : [b, a];
      const top = point(high, 0.5, high.height);
      const towards = (end: Vec3, share: number): Vec3 => [
        top[0] + (end[0] - top[0]) * share,
        top[1] + (end[1] - top[1]) * share + 0.012,
        top[2] + (end[2] - top[2]) * share,
      ];
      const tip = towards(top, 0);
      const ridge = towards(point(low, 0.5, low.height), 0.5);
      this.paper.triangle(
        [tip, ridge, towards(point(high, 0, 0), 0.34)],
        this.lighter(i % 2 ? 0.78 : 0.6),
      );
      this.paper.triangle([tip, ridge, towards(point(high, 1, 0), 0.34)], this.lighter(0.5));
    }
  }

  /** Hills in front would hide the home, so they are only drawn on its far side. */
  private isBehindModel([x, z]: Place): boolean {
    const back = (x - this.centre[0]) * 0.581 - (z - this.centre[1]) * 0.814;
    return back >= Math.hypot(this.halfWidth, this.halfDepth) * 0.55;
  }

  private trees(trees: TreeLine | TreeScatter): void {
    const { dice } = this;
    const inLine = 'bearing' in trees;
    for (let i = 0; i < Math.min(trees.count, inLine ? 11 : 26); i++) {
      const place = inLine
        ? this.alongLine(trees.bearing, squeeze(trees.distance) - 0.05, (i - 5) * 0.72)
        : this.at(
            this.bearingIn(trees.sector),
            this.squeezedIn(trees.distance) + dice.roll() * 0.3,
          );
      this.tree(place, 0.28 + 0.2 * dice.roll(), trees.broadleaf ?? false);
    }
  }

  private tree(place: Place, height: number, broadleaf: boolean): void {
    if (!this.allowed(place)) return;
    const [x, z] = place;
    const sides = 6;
    const spread = height * (broadleaf ? 0.42 : 0.3);
    const ring = (i: number, radius: number, y: number): Vec3 => {
      const angle = (i / sides) * Math.PI * 2;
      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    };
    const top: Vec3 = [x, height, z];
    for (let i = 0; i < sides; i++) {
      const colour = i < 3 ? this.darker(0.2) : this.darker(0.08);
      if (!broadleaf) {
        this.paper.triangle([ring(i, spread, 0.03), ring(i + 1, spread, 0.03), top], colour);
        continue;
      }
      const [low, middle] = [height * 0.2, height * 0.55];
      this.paper.quad(
        ring(i, spread * 0.6, low),
        ring(i + 1, spread * 0.6, low),
        ring(i + 1, spread, middle),
        ring(i, spread, middle),
        colour,
      );
      this.paper.triangle(
        [ring(i, spread, middle), ring(i + 1, spread, middle), top],
        colour.clone().lerp(new Color('#ffffff'), 0.12),
      );
    }
  }

  private boats({ sector, distance, count, vessel }: Boats): void {
    const shown = Math.min(count, 9);
    for (let i = 0; i < shown; i++) {
      const bearing = sector[0] + (sweep(sector) * (i + 0.5)) / shown;
      const place = this.at(bearing, this.squeezedIn(distance) + 0.15);
      if (!this.allowed(place)) continue;
      const [x, z] = place;
      if (vessel === 'sail') {
        this.paper.triangle(
          [
            [x - 0.02, 0.06, z],
            [x + 0.16, 0.06, z],
            [x, 0.42, z],
          ],
          this.lighter(0.8),
        );
        this.block(place, 0.24, 0.09, 0.06, 0, 0.5);
      } else {
        const long = vessel === 'freighter' || vessel === 'ferry';
        this.block(place, long ? 0.46 : 0.24, 0.13, 0.13, this.dice.roll() * 3, 0.5);
      }
    }
  }

  private cranes({ sector, distance, count }: Cranes): void {
    for (let i = 0; i < count; i++) {
      const place = this.at(sector[0] + (sweep(sector) * (i + 0.5)) / count, squeeze(distance));
      this.block(place, 0.07, 0.07, 0.85, 0);
      this.block(place, 0.07, 0.75, 0.07, 0);
    }
  }
}

export const buildLandscape = (home: Home, evening: boolean, keep: Keep = () => true): Group =>
  new LandscapeBuilder(home, evening, keep).build();
