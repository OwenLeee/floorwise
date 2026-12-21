import type { FloorPlan } from '../types';
import { casement, door, inside, item, outside, room, sliding } from './builders';

/** One full floor of a New Territories village house, with a balcony. */
export const villageHouseFloor: FloorPlan = {
  id: 'village-house-floor',
  storeys: [
    {
      width: 8.6,
      depth: 7.56,
      balconies: [{ x: 0.3, y: 7.66, width: 5, depth: 1.2 }],
      walls: [
        outside([0, 0], [8.6, 0], casement(0.8, 1.6), casement(4, 0.6), casement(6, 1.6)),
        outside([8.6, 0], [8.6, 7.56], door(3.2, 0.95, { swing: -1 }), casement(5.4, 1.4)),
        outside([0, 7.56], [8.6, 7.56], sliding(0.7, 2.2), casement(3.6, 1.4), casement(6.4, 1.2)),
        outside([0, 0], [0, 7.56], casement(4.2, 1.8)),
        inside([3.3, 0], [3.3, 2.9]),
        inside([5.3, 0], [5.3, 2.9]),
        inside(
          [0, 2.9],
          [8.6, 2.9],
          door(2.3, 0.8, { swing: -1 }),
          door(4.3, 0.7, { swing: -1 }),
          door(5.5, 0.8, { swing: -1 }),
        ),
        inside([5.6, 5.8], [5.6, 7.56]),
      ],
      rooms: [
        room('Living room', 'living', 0, 2.9, 5.6, 4.66),
        room('Main bedroom', 'sleeping', 0, 0, 3.3, 2.9),
        room('Second bedroom', 'sleeping', 5.3, 0, 3.3, 2.9),
        room('Kitchen', 'kitchen', 5.6, 2.9, 3, 4.66, { stand: [5.9, 3.4], lookAt: [8, 7] }),
        room('Bathroom', 'bathroom', 3.3, 0, 2, 2.9),
      ],
      furniture: [
        item('sofa', 0.15, 3.9, 0.95, 2.3, 'west'),
        item('coffee-table', 1.6, 4.5, 0.6, 1.1),
        item('tv-unit', 3, 3.05, 0.9, 0.35),
        item('table', 3.6, 5.3, 0.9, 1.5),
        item('chair', 3.15, 5.5, 0.42, 0.42, 'west'),
        item('chair', 3.15, 6.1, 0.42, 0.42, 'west'),
        item('chair', 4.55, 5.5, 0.42, 0.42, 'east'),
        item('chair', 4.55, 6.1, 0.42, 0.42, 'east'),
        item('bed', 0.15, 0.15, 1.5, 2.05),
        item('wardrobe', 2.65, 0.2, 0.55, 1.6, 'east'),
        item('bed', 7.35, 0.15, 1.1, 2),
        item('desk', 5.42, 0.25, 0.58, 1.3, 'west'),
        item('counter', 7.9, 5, 0.6, 2.45, 'east'),
        item('worktop', 5.75, 6.85, 2.15, 0.6, 'south'),
        item('toilet', 3.42, 1, 0.62, 0.4, 'west'),
        item('basin', 3.4, 1.7, 0.42, 0.55, 'west'),
        item('shower', 3.4, 0.1, 1.8, 0.8),
      ],
    },
  ],
};
