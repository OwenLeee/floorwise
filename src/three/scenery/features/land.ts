import type { Color } from 'three';
import type { Hills, TreeLine, TreeScatter } from '../../../data/types';
import { sweep } from '../../../geometry/windows';
import { blend } from '../../colour';
import type { Vec3 } from '../paper';
import type { ViewBuilder } from '../view-builder';

const PEAKS = 54;

/** Two ridges, the nearer one lower, folded like paper. */
export function drawHills(view: ViewBuilder, hills: Hills): void {
  const { sector, distance, depth, height, cover } = hills;
  const width = sweep(sector);
  const snowy = cover === 'snow';
  for (const back of [false, true]) {
    const seed = view.dice.roll() * 99;
    const scale = back ? 1 : 0.62;
    const foot = distance - (back ? 0 : depth * 0.55);
    const ridgeNoise = (bearing: number) =>
      0.5 +
      0.22 * Math.sin(bearing * 0.09 + seed) +
      0.16 * Math.sin(bearing * 0.23 + seed * 2) +
      0.1 * Math.sin(bearing * 0.61 + seed * 3) +
      (snowy ? 0.13 * Math.abs(Math.sin(bearing * 0.34 + seed)) : 0);
    const peaks = Array.from({ length: PEAKS + 1 }, (_, i) => {
      const bearing = sector[0] + (width * i) / PEAKS;
      const fade = Math.min(1, Math.min(i, PEAKS - i) / 7);
      const crag = cover === 'rock' && back && Math.abs(bearing - 52) < 7 ? 1.16 : 1;
      const top = height * scale * (ridgeNoise(bearing) + 0.28) * (0.12 + 0.88 * fade ** 0.8);
      return { bearing, height: top * crag };
    });

    const base = cover === 'forest' ? '#4f9c78' : snowy ? '#7fa3b8' : '#6fae86';
    const colour = view.tone(back || snowy ? base : '#5aa57f', foot);
    const snowLine = (i: number) => (snowy ? (i % 2 ? 0.7 : 0.8) : 0.7);
    for (let i = 0; i < PEAKS; i++) {
      const a = peaks[i];
      const b = peaks[i + 1];
      if (!a || !b) continue;
      const point = (peak: typeof a, away: number, share: number): Vec3 => {
        const [x, z] = view.at(peak.bearing, away);
        return [x, peak.height * share - view.drop, z];
      };
      const slope = (peak: typeof a, share: number) =>
        point(peak, foot + depth * 0.5 * share, share);
      const light = 0.9 + 0.08 * Math.sign(b.height - a.height) + 0.06 * (((i * 7) % 3) - 1);
      const face = colour.clone().multiplyScalar(light);
      const cap =
        snowy && back
          ? blend(view.tone('#ffffff', foot * 0.6), view.air.low, 0.1).multiplyScalar(light + 0.06)
          : face.clone().multiplyScalar(1.05);
      view.plain.quad(
        slope(a, 0),
        slope(b, 0),
        slope(b, snowLine(i + 1)),
        slope(a, snowLine(i)),
        face,
      );
      view.plain.quad(
        slope(a, snowLine(i)),
        slope(b, snowLine(i + 1)),
        slope(b, 1),
        slope(a, 1),
        cap,
      );
      view.plain.quad(
        slope(a, 1),
        slope(b, 1),
        point(b, foot + depth, 0),
        point(a, foot + depth, 0),
        face,
      );
    }
  }
}

export function drawTrees(view: ViewBuilder, trees: TreeLine | TreeScatter): void {
  const { dice } = view;
  for (let i = 0; i < trees.count; i++) {
    let place: readonly [number, number];
    let away: number;
    if ('bearing' in trees) {
      const spacing = trees.broadleaf ? 8.5 : 7;
      const along = (i - (trees.count - 1) / 2) * spacing + dice.roll() * 2;
      place = view.alongLine(trees.bearing, trees.distance, along);
      away = Math.hypot(trees.distance, along);
    } else {
      away = dice.between(trees.distance);
      place = view.at(view.bearingIn(trees.sector), away);
    }
    drawTree(view, place, dice.between(trees.height), away, trees);
  }
}

const LEAVES = ['#5fae7c', '#4f9c78', '#7dbb74'];

function drawTree(
  view: ViewBuilder,
  [x, z]: readonly [number, number],
  height: number,
  away: number,
  { broadleaf, blossom }: Pick<TreeLine, 'broadleaf' | 'blossom'>,
): void {
  const { dice, plain } = view;
  const leaf = blossom && dice.roll() < 0.75 ? '#f2a9c4' : dice.pick(LEAVES);
  const leaves = view.tone(leaf, away);
  const trunk = view.tone('#7a5a4a', away);
  const spread = height * (broadleaf ? 0.36 : 0.24);
  const y = -view.drop;
  const sides = broadleaf ? 7 : 6;
  const turn = (i: number) => ((i % sides) / sides) * Math.PI * 2;
  const ring =
    (radius: number, level: number) =>
    (i: number): Vec3 => [
      x + Math.cos(turn(i)) * radius,
      y + height * level,
      z + Math.sin(turn(i)) * radius,
    ];
  const rings = broadleaf
    ? [ring(spread * 0.55, 0.28), ring(spread, 0.5), ring(spread * 0.82, 0.78)]
    : [ring(spread, 0.16)];
  const top: Vec3 = [x, y + height, z];
  const fork = y + height * 0.4;

  plain.quad([x - 0.12, y, z], [x + 0.12, y, z], [x + 0.12, fork, z], [x - 0.12, fork, z], trunk);
  plain.quad([x, y, z - 0.12], [x, y, z + 0.12], [x, fork, z + 0.12], [x, fork, z - 0.12], trunk);
  rings.forEach((lower, level) => {
    const upper = rings[level + 1];
    for (let i = 0; i < sides; i++) {
      const light = 0.8 + 0.24 * (0.5 + 0.5 * Math.cos(turn(i) + 2.4)) + level * 0.05;
      const shade: Color = leaves.clone().multiplyScalar(light);
      if (upper) plain.quad(lower(i), lower(i + 1), upper(i + 1), upper(i), shade);
      else plain.triangle([lower(i), lower(i + 1), top], shade);
    }
  });
}
