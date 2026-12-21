import type { Street } from '../../../data/types';
import { INK } from '../../colour';
import { DARK_GLASS, PAPER_WHITE } from '../palettes';
import type { Paper, Vec3 } from '../paper';
import type { ViewBuilder } from '../view-builder';

/** Vehicles drive this far each way, then start again. */
const ROUTE = 150;
const HAZE = 20;

export function drawStreet(view: ViewBuilder, street: Street): void {
  const { bearing, distance, width } = street;
  view.strip(bearing, distance - 2.2, width + 4.4, 0.02, '#efe9df');
  view.strip(bearing, distance, width, 0.06, '#8b8ea6');
  drawLaneMarks(view, street);
  if (street.tram) addTrams(view, street);
  addCars(view, street);
}

function drawLaneMarks(view: ViewBuilder, { bearing, distance, width }: Street): void {
  const middle = distance + width / 2;
  const point = (away: number, along: number): Vec3 => {
    const [x, z] = view.alongLine(bearing, away, along);
    return [x, 0.1 - view.drop, z];
  };
  for (let i = -26; i < 26; i++) {
    const start = i * 6;
    const end = start + 2.4;
    view.plain.quad(
      point(middle - 0.08, start),
      point(middle - 0.08, end),
      point(middle + 0.08, end),
      point(middle + 0.08, start),
      view.tone(PAPER_WHITE, 40),
    );
  }
}

function addVehicle(
  view: ViewBuilder,
  bearing: number,
  away: number,
  speed: number,
  start: number,
  draw: (paper: Paper) => void,
): void {
  const vehicle = view.addMover(draw);
  const [dx, dz] = view.direction(bearing);
  vehicle.rotation.y = Math.atan2(-dx, -dz);
  const lap = ROUTE * 2;
  view.onTick((seconds) => {
    const along = ((((start + speed * seconds) % lap) + lap) % lap) - ROUTE;
    const [x, z] = view.alongLine(bearing, away, along);
    vehicle.position.set(x, 0.06 - view.drop, z);
  });
}

function addCars(view: ViewBuilder, street: Street): void {
  const { bearing, distance, width } = street;
  // Side streets in Vancouver are slower.
  const pace = street.cars && view.home.city === 'vancouver' ? 0.6 : 1;
  for (let i = 0; i < 4; i++) {
    const oncoming = i % 2 === 1;
    const colour = view.dice.pick(['#d9573f', '#f0b93a', PAPER_WHITE, '#3f7fae']);
    addVehicle(
      view,
      bearing,
      distance + (oncoming ? 1.8 : width - 1.8),
      (oncoming ? -7 : 7.5) * pace,
      i * 77 + 20,
      (paper) => {
        paper.box(-2.1, 0.35, -0.85, 4.2, 0.75, 1.7, view.tone(colour, HAZE));
        paper.box(-1.2, 1.1, -0.75, 2.4, 0.6, 1.5, view.tone(DARK_GLASS, HAZE));
        if (view.evening) {
          paper.box(-2.2, 0.55, -0.7, 0.12, 0.2, 1.4, view.cabinTone(DARK_GLASS, HAZE));
        }
      },
    );
  }
}

const TRAMS = [
  { lane: 5.2, speed: -5, start: 10, colour: '#2f7d5b' },
  { lane: 8, speed: 4.4, start: 190, colour: '#d9573f' },
  { lane: 5.2, speed: -5, start: 170, colour: '#f0b93a' },
];

/** Narrow double-deckers. */
function addTrams(view: ViewBuilder, { bearing, distance }: Street): void {
  for (const { lane, speed, start, colour } of TRAMS) {
    addVehicle(view, bearing, distance + lane, speed, start, (paper) => {
      const body = view.tone(colour, HAZE);
      const trim = view.tone(PAPER_WHITE, HAZE);
      paper.box(-4.6, 0.4, -1, 9.2, 2.3, 2, body);
      paper.box(-4.4, 2.7, -0.95, 8.8, 0.25, 1.9, trim);
      paper.box(-4.6, 2.95, -1, 9.2, 1.7, 2, body);
      paper.box(-4.3, 4.65, -0.9, 8.6, 0.2, 1.8, trim);
      for (const y of [1.5, 3.4]) {
        for (let i = 0; i < 6; i++) {
          for (const z of [-1.03, 1.01]) {
            paper.box(-4.2 + i * 1.42, y, z, 1.15, 0.85, 0.02, view.cabinTone(DARK_GLASS, HAZE));
          }
        }
      }
      paper.box(-0.05, 4.85, -0.05, 0.1, 1.2, 0.1, view.tone(INK, HAZE));
    });
  }
}
