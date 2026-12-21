import type { Boats, Vessel } from '../../../data/types';
import { INK } from '../../colour';
import { DARK_GLASS, PAPER_WHITE } from '../palettes';
import type { Paper } from '../paper';
import type { ViewBuilder } from '../view-builder';

/** Metres a second. Fishing boats stay at their moorings. */
const SPEED: Record<Vessel, number> = {
  ferry: 5,
  floatplane: 9,
  freighter: 0.6,
  sail: 0.8,
  fishing: 0,
};

export function drawBoats(view: ViewBuilder, { sector, distance, count, vessel }: Boats): void {
  const { dice } = view;
  for (let i = 0; i < count; i++) {
    const away = dice.between(distance);
    const bearing = view.bearingIn(sector);
    const [x, z] = view.at(bearing, away);
    const heading = dice.roll() * 6.28;
    const boat = view.addMover((paper) => shapes[vessel](view, paper, away));

    const speed = SPEED[vessel];
    const [dx, dz] = view.direction(bearing);
    const way = i % 2 ? 1 : -1;
    const [towardsX, towardsZ] = [-dz * way, dx * way];
    boat.rotation.y = speed ? Math.atan2(-towardsZ, towardsX) : heading;
    if (vessel === 'ferry') boat.scale.setScalar(0.9);

    const reach = Math.min(260, away * 0.7);
    const start = ((i * 0.6180339) % 1) * reach * 2;
    const swell = vessel === 'ferry' || vessel === 'freighter' ? 0.05 : 0.14;
    view.onTick((seconds) => {
      const along = speed ? ((start + seconds * speed) % (2 * reach)) - reach : 0;
      const bob = Math.sin(seconds * 0.7 + i) * swell;
      boat.position.set(x + towardsX * along, 0.1 - view.drop + bob, z + towardsZ * along);
    });
  }
}

type DrawBoat = (view: ViewBuilder, paper: Paper, away: number) => void;

/** A pointed hull with a pale deck. The bow is at +x. */
function hull(
  view: ViewBuilder,
  paper: Paper,
  away: number,
  length: number,
  width: number,
  height: number,
  colour: string,
): void {
  const side = view.tone(colour, away);
  const deck = view.tone(PAPER_WHITE, away);
  const stern = -length / 2;
  const shoulder = length * 0.3;
  const half = width / 2;
  const outline = [
    [stern, -half],
    [shoulder, -half],
    [length / 2, 0],
    [shoulder, half],
    [stern, half],
  ] as const;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length] ?? [ax, az];
    paper.quad(
      [ax, 0, az],
      [bx, 0, bz],
      [bx, height, bz],
      [ax, height, az],
      side.clone().multiplyScalar(i % 2 ? 0.85 : 1),
    );
  });
  paper.quad(
    [stern, height, -half],
    [shoulder, height, -half],
    [shoulder, height, half],
    [stern, height, half],
    deck,
  );
  paper.triangle(
    [
      [shoulder, height, -half],
      [length / 2, height, 0],
      [shoulder, height, half],
    ],
    deck,
  );
}

const shapes: Record<Vessel, DrawBoat> = {
  ferry(view, paper, away) {
    const white = view.tone(PAPER_WHITE, away);
    hull(view, paper, away, 34, 9, 3.2, '#2f7d5b');
    paper.box(-13, 3.2, -4, 24, 2.8, 8, white);
    paper.box(-11, 6, -3.6, 20, 2.4, 7.2, white);
    paper.box(-13.02, 4, -4.05, 24, 1.2, 8.1, view.cabinTone(DARK_GLASS, away));
    paper.box(-2, 8.4, -1.2, 3, 3.4, 2.4, view.tone('#2f7d5b', away));
  },
  fishing(view, paper, away) {
    hull(view, paper, away, 15, 5, 2.2, view.dice.pick(['#a05a43', '#2f7d5b', '#3f7fae']));
    paper.box(-6, 2.2, -2, 6, 2.7, 4, view.tone(PAPER_WHITE, away));
    paper.box(-6.4, 4.9, -2.3, 7, 0.3, 4.6, view.tone('#d9573f', away));
    paper.box(2, 2.2, -0.12, 0.24, 7, 0.24, view.tone(INK, away));
    if (view.evening) paper.box(-1, 3, -0.6, 2, 0.7, 1.2, view.cabinTone(DARK_GLASS, away));
  },
  sail(view, paper, away) {
    hull(view, paper, away, 9, 2.8, 1.1, PAPER_WHITE);
    paper.box(0.2, 1.1, -0.07, 0.14, 11, 0.14, view.tone(INK, away));
    paper.triangle(
      [
        [0, 2.2, 0],
        [-4.2, 2.2, 0.3],
        [0, 11.6, 0],
      ],
      view.tone(PAPER_WHITE, away),
    );
    paper.triangle(
      [
        [0.6, 2, 0],
        [4, 1.7, -0.3],
        [0.6, 10, 0],
      ],
      view.tone('#d9573f', away),
    );
  },
  freighter(view, paper, away) {
    hull(view, paper, away, 120, 19, 11, view.dice.pick(['#8a3f3a', DARK_GLASS, '#2f6f5b']));
    paper.box(-54, 11, -8, 13, 17, 16, view.tone(PAPER_WHITE, away));
    for (let i = 0; i < 4; i++) {
      paper.box(-34 + i * 20, 11, -7, 15, 2.4, 14, view.tone('#d9a441', away));
    }
    if (view.evening) {
      paper.box(-54, 24, -8.2, 13.2, 1.6, 16.4, view.cabinTone(DARK_GLASS, away));
    }
  },
  floatplane(view, paper, away) {
    const white = view.tone(PAPER_WHITE, away);
    const yellow = view.tone('#f0b93a', away);
    hull(view, paper, away, 9, 1.7, 2, PAPER_WHITE);
    paper.box(-1, 2.1, -7, 2, 0.25, 14, yellow);
    paper.box(-4.4, 1.8, -2, 1.2, 0.2, 4, yellow);
    paper.box(-4.4, 1.8, -0.1, 1.3, 2.2, 0.2, view.tone('#d9573f', away));
    paper.box(-3, -0.6, -1.9, 6, 0.5, 0.7, white);
    paper.box(-3, -0.6, 1.2, 6, 0.5, 0.7, white);
  },
};
