import { DoubleSide, Group, MeshBasicMaterial } from 'three';
import { blend } from '../../colour';
import { Paper, type Vec3 } from '../paper';
import type { ViewBuilder } from '../view-builder';

/** Beyond everything else. */
const EDGE = 2900;
const SLICES = 48;
const FULL_TURN = Math.PI * 2;

export function drawGround(view: ViewBuilder): void {
  const rings = [0, 60, 200, 500, 1000, EDGE];
  const [cx, cz] = view.centre;
  const point = (radius: number, slice: number): Vec3 => {
    const angle = (slice / SLICES) * FULL_TURN;
    return [cx + Math.sin(angle) * radius, -view.drop - 0.4, cz - Math.cos(angle) * radius];
  };
  for (let slice = 0; slice < SLICES; slice++) {
    for (let i = 0; i < rings.length - 1; i++) {
      const inner = rings[i] ?? 0;
      const outer = rings[i + 1] ?? EDGE;
      view.plain.quad(
        point(inner, slice),
        point(inner, slice + 1),
        point(outer, slice + 1),
        point(outer, slice),
        view.groundTone(inner),
      );
    }
  }
}

/** A dome that runs from haze at the horizon to the sky colour overhead. */
export function drawSky(view: ViewBuilder): void {
  const paper = new Paper();
  const levels = [-0.12, 0.02, 0.1, 0.24, 0.5, 1];
  const [cx, cz] = view.centre;
  const point = (level: number, slice: number): Vec3 => {
    const angle = (slice / SLICES) * FULL_TURN;
    const rise = level * (Math.PI / 2);
    const radius = Math.cos(rise) * EDGE;
    return [cx + Math.sin(angle) * radius, Math.sin(rise) * EDGE, cz - Math.cos(angle) * radius];
  };
  const colourAt = (level: number) => blend(view.air.low, view.air.sky, Math.max(0, level) ** 0.55);
  for (let slice = 0; slice < SLICES; slice++) {
    for (let i = 0; i < levels.length - 1; i++) {
      const low = levels[i] ?? 0;
      const high = levels[i + 1] ?? 1;
      const [a, b] = [point(low, slice), point(low, slice + 1)];
      const [c, d] = [point(high, slice + 1), point(high, slice)];
      const [lowColour, highColour] = [colourAt(low), colourAt(high)];
      paper.triangle([a, b, c], [lowColour, lowColour, highColour]);
      paper.triangle([a, c, d], [lowColour, highColour, highColour]);
    }
  }
  const dome = paper.toMesh(
    new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, depthWrite: false }),
  );
  dome.renderOrder = -2;
  view.group.add(dome);
}

/** Paper clouds that turn slowly round the home. */
export function drawClouds(view: ViewBuilder): void {
  const { dice, air } = view;
  const paper = new Paper();
  const colour = view.evening ? blend(air.low, air.sky, 0.55) : blend('#ffffff', air.low, 0.25);
  const [cx, cz] = view.centre;
  const away = 1700;
  for (let i = 0; i < 11; i++) {
    const [dx, dz] = view.direction(i * 33 + dice.roll() * 20);
    const height = 260 + dice.roll() * 520;
    const width = 120 + dice.roll() * 170;
    const point = (u: number, v: number): Vec3 => [
      cx + dx * away - dz * u,
      height + v,
      cz + dz * away + dx * u,
    ];
    const base = -width * 0.05;
    const puffs = [
      [-0.55, 0, 0.22],
      [-0.15, 0.06, 0.32],
      [0.3, 0, 0.26],
      [0.62, -0.02, 0.15],
    ] as const;
    for (const [u, v, radius] of puffs) {
      const steps = 14;
      const rim = (step: number) => {
        const angle = (step / steps) * Math.PI;
        return point(
          (u + Math.cos(angle) * radius) * width,
          (v + Math.sin(angle) * radius * 0.62) * width + base,
        );
      };
      for (let step = 0; step < steps; step++) {
        paper.triangle([point(u * width, base), rim(step), rim(step + 1)], colour);
      }
    }
    paper.quad(
      point(-width * 0.77, base),
      point(width * 0.77, base),
      point(width * 0.7, -width * 0.09),
      point(-width * 0.7, -width * 0.09),
      colour,
    );
  }
  const clouds = paper.toMesh(
    new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, depthWrite: false }),
  );
  clouds.renderOrder = -1;
  const pivot = new Group();
  pivot.position.set(cx, 0, cz);
  clouds.position.set(-cx, 0, -cz);
  pivot.add(clouds);
  view.group.add(pivot);
  view.onTick((seconds) => {
    pivot.rotation.y = seconds * 0.0016;
  });
}
