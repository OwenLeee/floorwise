import type { Cranes, Terrace, Towers } from '../../../data/types';
import { sweep } from '../../../geometry/windows';
import { PAPER_WHITE, palettes } from '../palettes';
import type { ViewBuilder } from '../view-builder';

export function drawTowers(view: ViewBuilder, towers: Towers): void {
  const { sector, distance, height, width, count, facade, crossPlan, podium, crown } = towers;
  const { dice } = view;
  // Far skylines may overlap more than nearby blocks.
  const spacing = podium ? 0.72 : distance[0] > 500 ? 0.4 : 0.56;
  const sites: { x: number; z: number; w: number; away: number; bearing: number }[] = [];
  for (let tries = 0; sites.length < count && tries < count * 9; tries++) {
    const bearing = view.bearingIn(sector);
    const away = distance[0] + (distance[1] - distance[0]) * dice.roll() ** 0.8;
    const w = dice.between(width);
    const [x, z] = view.at(bearing, away);
    if (sites.some((site) => Math.hypot(site.x - x, site.z - z) < (site.w + w) * spacing)) continue;
    sites.push({ x, z, w, away, bearing });
  }

  for (const { x, z, w, away, bearing } of sites) {
    const h = dice.between(height) * (dice.roll() < 0.2 ? 1.12 : 1);
    const colour = dice.pick(palettes[towers.palette]);
    const turn =
      ((bearing - view.home.topFaces) * 0.6 * Math.PI) / 180 + (dice.roll() < 0.5 ? 0 : 0.3);
    const d = w * (0.7 + dice.roll() * 0.4);
    const common = { x, z, turn, colour, away };
    if (crossPlan) {
      view.building(facade, { ...common, width: w, depth: w * 0.36, height: h });
      view.building(facade, { ...common, width: w * 0.36, depth: w, height: h });
      view.building('plain', { ...common, width: w * 0.3, depth: w * 0.3, height: 5, base: h });
      continue;
    }
    view.building(facade, { ...common, width: w, depth: d, height: h });
    if (podium) {
      const base = { ...common, colour: '#efe9df', width: w * 1.45, depth: d * 1.4, height: 8 };
      view.building('glass', base);
    }
    if (crown || dice.roll() < 0.35) {
      const share = 0.55 + 0.2 * dice.roll();
      const rise = h * (crown ? 0.16 : 0.05) + 2;
      view.building(facade, {
        ...common,
        width: w * share,
        depth: d * share,
        height: rise,
        base: h,
      });
      if (crown && dice.roll() < 0.4) {
        view.building('plain', {
          ...common,
          colour: PAPER_WHITE,
          width: 1.2,
          depth: 1.2,
          height: h * 0.2,
          base: h * 1.16,
        });
      }
    }
  }
}

const TERRACE_DEPTH = 12;
const ROOFS = ['#6f6a86', '#8a5f58', '#5f7a84'];
const SIGNS = ['#e2483d', '#f7c52b', '#2f9e7a', '#e45c9c', '#3f7fae'];

export function drawTerrace(view: ViewBuilder, terrace: Terrace): void {
  const { bearing, distance, facade, gable, signs, gap = 0 } = terrace;
  const { dice } = view;
  const [dx, dz] = view.direction(bearing);
  const turn = Math.atan2(dx, -dz);
  for (let along = -95; along < 95; ) {
    const width = dice.between(terrace.width);
    const height = dice.between(terrace.height);
    const [x, z] = view.alongLine(bearing, distance + TERRACE_DEPTH / 2, along + width / 2);
    const colour = dice.pick(palettes[terrace.palette]);
    const away = Math.hypot(distance, along);
    const common = { x, z, turn, away };
    view.building(facade, {
      ...common,
      colour,
      width,
      depth: TERRACE_DEPTH,
      height: height * (gable ? 0.68 : 1),
    });
    const house: House = { x, z, turn, width, height, colour, away };
    if (gable) drawGableAndPorch(view, house);
    else {
      view.building('plain', {
        ...common,
        colour,
        width: width * 0.96,
        depth: TERRACE_DEPTH * 0.96,
        height: 1.1,
        base: height,
      });
      if (facade === 'brick') {
        view.building('plain', {
          ...common,
          colour: '#efe3cf',
          width: width + 0.5,
          depth: TERRACE_DEPTH + 0.5,
          height: 0.6,
          base: height - 1,
        });
      }
    }
    if (signs) drawSigns(view, house);
    along += width + gap;
  }
}

interface House {
  x: number;
  z: number;
  turn: number;
  width: number;
  height: number;
  colour: string;
  away: number;
}

function drawGableAndPorch(view: ViewBuilder, house: House): void {
  const { width: w, height, colour, away } = house;
  const { plain } = view;
  const point = view.footprint(house.x, house.z, house.turn);
  const eaves = height * 0.66;
  const ridge = height * 1.12;
  const roof = view.dice.pick(ROOFS);
  const side = w / 2 + 0.6;
  const end = TERRACE_DEPTH / 2 + 0.6;
  const front = TERRACE_DEPTH / 2;
  for (const s of [-1, 1]) {
    plain.quad(
      point(s * side, -end, eaves),
      point(0, -end, ridge),
      point(0, end, ridge),
      point(s * side, end, eaves),
      view.tone(roof, away, s < 0 ? 0.92 : 1.05),
    );
  }
  for (const s of [-1, 1]) {
    plain.triangle(
      [
        point(-w / 2, s * front, eaves),
        point(w / 2, s * front, eaves),
        point(0, s * front, ridge - 0.4),
      ],
      view.tone(colour, away),
    );
  }
  plain.quad(
    point(-w * 0.4, front, 2.9),
    point(w * 0.4, front, 2.9),
    point(w * 0.4, front + 2.2, 2.5),
    point(-w * 0.4, front + 2.2, 2.5),
    view.tone(roof, away),
  );
  for (const post of [-0.38, -0.12, 0.12, 0.38]) {
    const u = w * post;
    plain.quad(
      point(u - 0.1, front + 2.1, 0.3),
      point(u + 0.1, front + 2.1, 0.3),
      point(u + 0.1, front + 2.1, 2.6),
      point(u - 0.1, front + 2.1, 2.6),
      view.tone(PAPER_WHITE, away),
    );
  }
}

/** Shop signs that stand out over the pavement. They carry no words. */
function drawSigns(view: ViewBuilder, house: House): void {
  const { dice, plain } = view;
  const point = view.footprint(house.x, house.z, house.turn);
  const front = TERRACE_DEPTH / 2;
  for (let i = 0; i < 2; i++) {
    if (dice.roll() >= 0.8) continue;
    const size = 2 + dice.roll() * 4;
    const base = 4 + dice.roll() * (house.height - 10);
    const left = (dice.roll() - 0.5) * house.width * 0.8 - 0.12;
    const right = left + 0.42;
    const day = dice.pick(SIGNS);
    const colour = view.evening ? view.glow(day) : view.tone(day, house.away);
    const upright = (u0: number, v0: number, u1: number, v1: number) =>
      plain.quad(
        point(u0, v0, base),
        point(u1, v1, base),
        point(u1, v1, base + size),
        point(u0, v0, base + size),
        colour,
      );
    upright(left, front, left, front + 1.7);
    upright(left, front + 1.7, right, front + 1.7);
    upright(right, front, right, front + 1.7);
  }
}

const CRANE = '#e2674a';
const CONTAINERS = [CRANE, '#f0b93a', '#3f7fae', '#5aa57f'];

/** Port cranes, with stacks of containers beside them. */
export function drawCranes(view: ViewBuilder, { sector, distance, count }: Cranes): void {
  for (let i = 0; i < count; i++) {
    const [x, z] = view.at(sector[0] + (sweep(sector) * (i + 0.5)) / count, distance);
    const block = (
      dx: number,
      dz: number,
      width: number,
      depth: number,
      height: number,
      base = 0,
      colour = CRANE,
    ) =>
      view.building('plain', {
        x: x + dx,
        z: z + dz,
        width,
        depth,
        height,
        base,
        colour,
        turn: 0,
        away: distance,
      });
    block(-5, 0, 1.2, 1.2, 30);
    block(5, 0, 1.2, 1.2, 30);
    block(0, 0, 13, 1.4, 1.6, 28);
    block(0, -8, 1.6, 44, 1.6, 31);
    block(0, 0, 1.2, 1.2, 12, 31);
    for (let k = 0; k < 4; k++) {
      block(14 + k * 7, 3, 6.2, 2.6, 2.6 + 2.6 * (k % 3), 0, view.dice.pick(CONTAINERS));
    }
  }
}
