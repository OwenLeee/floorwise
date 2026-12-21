import type { FloorPlan } from '../types';
import { bay, casement, door, gap, inside, item, outside, room } from './builders';

/** A Hong Kong one-bedroom with two bay windows on the same side. */
export const towerOneBedroom: FloorPlan = {
  id: 'tower-one-bedroom',
  storeys: [
    {
      width: 6.4,
      depth: 6,
      walls: [
        outside([0, 0], [6.4, 0], bay(0.7, 2), bay(4.1, 1.6)),
        outside([6.4, 0], [6.4, 6], casement(4.2, 0.6)),
        outside([0, 6], [6.4, 6], door(2.35, 0.9, { swing: -1 })),
        outside([0, 0], [0, 6], casement(4.7, 0.8)),
        inside([3.4, 0], [3.4, 3.2]),
        inside([3.4, 3.2], [6.4, 3.2], door(0.12, 0.8, { swing: -1 })),
        inside([0, 4.2], [2, 4.2]),
        inside([2, 4.2], [2, 6], gap(0.15, 0.85)),
        inside([4.4, 3.2], [4.4, 6], door(1.2, 0.7, { swing: -1 })),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 3.4, 4.2),
        room('Bedroom', 'sleeping', 3.4, 0, 3, 3.2),
        room('Kitchen', 'kitchen', 0, 4.2, 2, 1.8, { stand: [1.85, 4.6], lookAt: [0.1, 5.6] }),
        room('Bathroom', 'bathroom', 4.4, 3.2, 2, 2.8),
        room('Hall', 'hall', 2, 4.2, 2.4, 1.8),
        room('Passage', 'hall', 3.4, 3.2, 1, 1),
      ],
      furniture: [
        item('sofa', 0.15, 1.1, 0.85, 2, 'west'),
        item('table', 1.75, 2.7, 0.85, 1.1),
        item('chair', 2.65, 3, 0.42, 0.42, 'east'),
        item('chair', 1.28, 3, 0.42, 0.42, 'west'),
        item('coffee-table', 1.35, 1.55, 0.5, 1),
        item('bed', 4.35, 0.15, 1.5, 2.05),
        item('wardrobe', 3.5, 0.4, 0.55, 1.5, 'west'),
        item('counter', 0.1, 5.3, 1.85, 0.6, 'south'),
        item('toilet', 5.62, 4, 0.62, 0.4, 'east'),
        item('basin', 5.85, 3.3, 0.42, 0.55, 'east'),
        item('shower', 4.55, 5, 1.7, 0.85),
      ],
    },
  ],
};
