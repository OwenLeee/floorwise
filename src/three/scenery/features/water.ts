import type { River, Water } from '../../../data/types';
import { sweep } from '../../../geometry/windows';
import { blend } from '../../colour';
import { WATER } from '../palettes';
import type { Vec3 } from '../paper';
import type { ViewBuilder } from '../view-builder';

const GLINTS = 70;

export function drawWater(view: ViewBuilder, { sector, distance }: Water): void {
  const [near, far] = distance;
  const width = sweep(sector);
  const bands = [0, 0.12, 0.35, 0.65, 1].map((share) => near + (far - near) * share);
  const steps = 40;
  for (let band = 0; band < bands.length - 1; band++) {
    const inner = bands[band] ?? near;
    const outer = bands[band + 1] ?? far;
    const colour = view.tone(WATER, (inner + outer) / 2, view.evening ? 1.25 : 1);
    const point = (away: number, bearing: number): Vec3 => {
      const [x, z] = view.at(bearing, away);
      return [x, 0.05 - view.drop, z];
    };
    for (let i = 0; i < steps; i++) {
      const from = sector[0] + (width * i) / steps;
      const to = sector[0] + (width * (i + 1)) / steps;
      view.plain.quad(
        point(inner, from),
        point(inner, to),
        point(outer, to),
        point(outer, from),
        colour,
      );
    }
  }

  // Short strokes of light on the water, across the line of sight.
  const [dx, dz] = view.direction(sector[0] + width / 2);
  for (let i = 0; i < GLINTS; i++) {
    const away = near + (Math.min(far, 900) - near) * view.dice.roll() ** 1.4;
    const [x, z] = view.at(view.bearingIn(sector), away);
    const half = 2 + away * 0.03;
    const thick = away * 0.004;
    const y = 0.12 - view.drop;
    const colour =
      view.evening && view.dice.roll() < 0.6
        ? blend('#ffca7a', view.air.low, 0.35)
        : view.tone('#ffffff', away);
    view.plain.quad(
      [x + dz * half, y, z - dx * half],
      [x - dz * half, y, z + dx * half],
      [x - dz * half + dx * thick, y, z + dx * half + dz * thick],
      [x + dz * half + dx * thick, y, z - dx * half + dz * thick],
      colour,
    );
  }
}

export function drawRiver(view: ViewBuilder, { bearing, distance, width }: River): void {
  view.strip(bearing, distance, width, 0.06, WATER, 900);
}
