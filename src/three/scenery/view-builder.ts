import { AdditiveBlending, Color, DoubleSide, Group, type Mesh, MeshBasicMaterial } from 'three';
import type { Facade, Home, Range } from '../../data/types';
import { STOREY_HEIGHT } from '../../geometry/furniture';
import { sweep } from '../../geometry/windows';
import { blend } from '../colour';
import { type Air, airAround } from './air';
import { facadeTexture, OPENINGS } from './facade-textures';
import { LAMPLIGHT } from './palettes';
import { Paper, type Vec3 } from './paper';
import { Dice } from './random';

type Move = (seconds: number) => void;

/** Metres that one texture tile covers, across and up. */
const TILE: Record<Facade, readonly [number, number]> = {
  estate: [21, 23.2],
  glass: [30, 23.2],
  brick: [24, 29],
  house: [24, 29],
};

interface BuildingBox {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  turn: number;
  colour: string;
  /** Distance from the home, which sets how much haze there is. */
  away: number;
  /** Height of the base above the street. */
  base?: number;
}

/**
 * The world outside one storey of one home, in metres, with the home's eye line in place.
 * Features use these helpers and never deal with compass bearings or haze themselves.
 */
export class ViewBuilder {
  readonly group = new Group();
  readonly plain = new Paper();
  readonly air: Air;
  readonly dice: Dice;
  readonly centre: readonly [x: number, z: number];
  /** The street is this far below the floor. */
  readonly drop: number;
  private readonly facades: Record<Facade, Paper> = {
    estate: new Paper(),
    glass: new Paper(),
    brick: new Paper(),
    house: new Paper(),
  };
  private readonly moves: Move[] = [];

  constructor(
    readonly home: Home,
    storey: number,
    readonly evening: boolean,
  ) {
    const ground = home.plan.storeys[0];
    this.centre = [(ground?.width ?? 0) / 2, (ground?.depth ?? 0) / 2];
    this.air = airAround(home.paint, evening);
    this.dice = new Dice(home.scenerySeed, 7);
    this.drop = (home.storey - 1 + storey) * STOREY_HEIGHT + (home.storey === 1 ? 0.45 : 3);
  }

  // -------------------------------------------------------------- directions

  /** A unit step towards a compass bearing, in model space. */
  direction(bearing: number): readonly [x: number, z: number] {
    const angle = ((bearing - this.home.topFaces) * Math.PI) / 180;
    return [Math.sin(angle), -Math.cos(angle)];
  }

  at(bearing: number, away: number): readonly [x: number, z: number] {
    const [dx, dz] = this.direction(bearing);
    return [this.centre[0] + dx * away, this.centre[1] + dz * away];
  }

  /** A point on a line that passes the home: `away` from it, then `along` the line. */
  alongLine(bearing: number, away: number, along: number): readonly [x: number, z: number] {
    const [dx, dz] = this.direction(bearing);
    return [this.centre[0] + dx * away - dz * along, this.centre[1] + dz * away + dx * along];
  }

  bearingIn(sector: Range): number {
    return sector[0] + sweep(sector) * this.dice.roll();
  }

  // ------------------------------------------------------------------ colour

  private haze(away: number): number {
    const range = this.evening ? 1250 : 1050;
    return Math.min(1, Math.max(0, (away - 20) / range)) ** 0.8;
  }

  /** A colour as it looks from the home: tinted by its paint, dimmed at dusk, paler far away. */
  tone(colour: string, away: number, strength = 1): Color {
    const seen = blend(colour, this.home.paint, this.evening ? 0.08 : 0.3);
    if (this.evening) seen.lerp(new Color('#14163a'), 0.74);
    seen.multiplyScalar(strength);
    return seen.lerp(this.air.low, this.haze(away) * (this.evening ? 0.72 : 0.8));
  }

  groundTone(away: number): Color {
    return blend(this.air.ground, this.air.low, this.haze(away * 1.2 + 20));
  }

  /** Windows of vehicles and boats: dark glass by day, lamplight in the evening. */
  cabinTone(day: string, away: number): Color {
    return this.evening ? new Color(LAMPLIGHT) : this.tone(day, away);
  }

  /** Neon after dark: the colour itself, a little paler, with no haze. */
  glow(colour: string): Color {
    return blend(colour, '#ffffff', 0.25);
  }

  // ------------------------------------------------------------------ shapes

  /** Turns local coordinates on a footprint into model space. */
  footprint(x: number, z: number, turn: number): (u: number, v: number, height: number) => Vec3 {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    return (u, v, height) => [x + u * cos - v * sin, height - this.drop, z + u * sin + v * cos];
  }

  building(facade: Facade | 'plain', box: BuildingBox): void {
    const { x, z, width: w, depth: d, height, turn, colour, away, base = 0 } = box;
    const paper = facade === 'plain' ? this.plain : this.facades[facade];
    const point = this.footprint(x, z, turn);
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ] as const;
    const [tileWidth, tileHeight] = facade === 'plain' ? TILE.brick : TILE[facade];
    const whole = (metres: number, tile: number) =>
      Math.max(1, Math.round((metres / tile) * OPENINGS)) / OPENINGS;
    for (let i = 0; i < 4; i++) {
      const [au, av] = corners[i] as readonly [number, number];
      const [bu, bv] = corners[(i + 1) % 4] as readonly [number, number];
      const length = Math.hypot(bu - au, bv - av);
      const nu = (bv - av) / length;
      const nv = -(bu - au) / length;
      const facingX = nu * Math.cos(turn) - nv * Math.sin(turn);
      const facingZ = nu * Math.sin(turn) + nv * Math.cos(turn);
      const light = 0.86 + 0.16 * (facingX * -0.55 + facingZ * -0.83 * 0.6);
      const across = whole(length, tileWidth);
      const up = whole(height, tileHeight);
      paper.quad(
        point(au, av, base),
        point(bu, bv, base),
        point(bu, bv, base + height),
        point(au, av, base + height),
        this.tone(colour, away, light),
        [
          [0, 0],
          [across, 0],
          [across, up],
          [0, up],
        ],
      );
    }
    const [a, b, c, e] = corners.map(([u, v]) => point(u, v, base + height));
    if (a && b && c && e) this.plain.quad(a, b, c, e, this.tone(colour, away, 1.06));
  }

  /** A flat band that runs in a straight line past the home. */
  strip(
    bearing: number,
    away: number,
    width: number,
    height: number,
    colour: string,
    reach = 700,
  ): void {
    const pieces = 10;
    const point = (across: number, along: number): Vec3 => {
      const [x, z] = this.alongLine(bearing, across, along);
      return [x, height - this.drop, z];
    };
    for (let i = 0; i < pieces; i++) {
      const start = -reach + (reach * 2 * i) / pieces;
      const end = start + (reach * 2) / pieces;
      this.plain.quad(
        point(away, start),
        point(away, end),
        point(away + width, end),
        point(away + width, start),
        this.tone(colour, Math.hypot(away, (start + end) / 2)),
      );
    }
  }

  // ---------------------------------------------------------------- movement

  /** Adds something that moves on its own. */
  addMover(draw: (paper: Paper) => void): Mesh {
    const paper = new Paper();
    draw(paper);
    const mesh = paper.toMesh();
    this.group.add(mesh);
    return mesh;
  }

  onTick(move: Move): void {
    this.moves.push(move);
  }

  /** Turns everything collected so far into meshes. */
  finish(): { group: Group; tick: Move } {
    for (const [facade, paper] of Object.entries(this.facades) as [Facade, Paper][]) {
      if (paper.isEmpty) continue;
      const walls = paper.toMesh(
        new MeshBasicMaterial({
          vertexColors: true,
          map: facadeTexture(facade, false),
          side: DoubleSide,
        }),
      );
      this.group.add(walls);
      if (this.evening) {
        const lights = walls.clone();
        lights.material = new MeshBasicMaterial({
          map: facadeTexture(facade, true),
          opacity: 0.82,
          blending: AdditiveBlending,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
        });
        lights.renderOrder = 1;
        this.group.add(lights);
      }
    }
    this.group.add(this.plain.toMesh());
    const tick: Move = (seconds) => {
      for (const move of this.moves) move(seconds);
    };
    tick(0);
    return { group: this.group, tick };
  }
}
