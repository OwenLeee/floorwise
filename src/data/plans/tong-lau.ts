import type { FloorPlan } from '../types';
import { casement, door, inside, item, outside, room } from './builders';

/** A long tong lau: one room deep, with a corridor along the back. */
export const tongLau: FloorPlan = {
  id: 'tong-lau',
  storeys: [
    {
      width: 9.6,
      depth: 3.6,
      walls: [
        outside([0, 0], [9.6, 0], casement(5, 1.2), casement(7.25, 0.6), casement(8.6, 0.6)),
        outside([9.6, 0], [9.6, 3.6], door(2.62, 0.85, { swing: -1, hinge: 'end' })),
        outside([0, 3.6], [9.6, 3.6]),
        outside([0, 0], [0, 3.6], casement(0.4, 2.8)),
        inside([4.2, 0], [4.2, 2.5]),
        inside(
          [4.2, 2.5],
          [9.6, 2.5],
          door(0.15, 0.8, { swing: -1 }),
          door(3.22, 0.7, { swing: -1, hinge: 'end' }),
          door(4.35, 0.7, { swing: -1 }),
        ),
        inside([6.9, 0], [6.9, 2.5]),
        inside([8.2, 0], [8.2, 2.5]),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 4.2, 3.6),
        room('Bedroom', 'sleeping', 4.2, 0, 2.7, 2.5),
        room('Kitchen', 'kitchen', 6.9, 0, 1.3, 2.5, { stand: [7.9, 2.3], lookAt: [7.2, 0.2] }),
        room('Bathroom', 'bathroom', 8.2, 0, 1.4, 2.5, { stand: [8.87, 2.1], lookAt: [8.95, 0.4] }),
        room('Hall', 'hall', 4.2, 2.5, 5.4, 1.1),
      ],
      furniture: [
        item('sofa', 1, 2.6, 2, 0.85, 'south'),
        item('coffee-table', 1.5, 1.75, 1, 0.5),
        item('table', 2.9, 0.3, 0.85, 0.85),
        item('chair', 2.42, 0.5, 0.42, 0.42, 'west'),
        item('chair', 3.1, 1.22, 0.42, 0.42, 'south'),
        item('tv-unit', 1, 0.12, 1.4, 0.35),
        item('bed', 5.35, 0.12, 1.4, 2),
        item('counter', 7, 0.1, 0.6, 1.8, 'west'),
        item('toilet', 9, 0.95, 0.5, 0.4, 'east'),
        item('basin', 9.05, 1.42, 0.42, 0.5, 'east'),
        item('shower', 8.3, 0.1, 1.2, 0.75),
      ],
    },
  ],
};
