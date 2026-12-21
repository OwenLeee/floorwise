import type { FloorPlan } from '../types';
import { bay, casement, door, inside, item, outside, room } from './builders';

/** A Hong Kong two-bedroom with a full kitchen and bay windows front and back. */
export const towerTwoBedroom: FloorPlan = {
  id: 'tower-two-bedroom',
  storeys: [
    {
      width: 7.2,
      depth: 6.2,
      walls: [
        outside([0, 0], [7.2, 0], bay(0.7, 2.2), bay(4.7, 1.7)),
        outside([7.2, 0], [7.2, 6.2], casement(3, 0.6)),
        outside([0, 6.2], [7.2, 6.2], door(2.65, 0.85, { swing: -1 }), bay(4.6, 1.5)),
        outside([0, 0], [0, 6.2], casement(1.1, 1.4), casement(4.8, 0.8)),
        inside([3.8, 0], [3.8, 2.6]),
        inside([3.8, 2.6], [7.2, 2.6], door(0.15, 0.75, { swing: -1 })),
        inside([5.5, 2.6], [5.5, 4.1], door(0.1, 0.65, { swing: -1 })),
        inside([3.8, 4.1], [7.2, 4.1], door(0.15, 0.75)),
        inside([3.8, 4.1], [3.8, 6.2]),
        inside([0, 4], [2.3, 4]),
        inside([2.3, 4], [2.3, 6.2], door(0.15, 0.75)),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 3.8, 4),
        room('Main bedroom', 'sleeping', 3.8, 0, 3.4, 2.6),
        room('Second bedroom', 'sleeping', 3.8, 4.1, 3.4, 2.1),
        room('Kitchen', 'kitchen', 0, 4, 2.3, 2.2),
        room('Bathroom', 'bathroom', 5.5, 2.6, 1.7, 1.5),
        room('Hall', 'hall', 2.3, 4, 1.5, 2.2),
        room('Hall', 'hall', 3.8, 2.6, 1.7, 1.5),
      ],
      furniture: [
        item('sofa', 0.15, 0.6, 0.85, 1.9, 'west'),
        item('coffee-table', 1.35, 1.1, 0.5, 0.9),
        item('tv-unit', 3.4, 0.5, 0.32, 1.7, 'east'),
        item('table', 1.2, 2.72, 1.2, 0.75),
        item('chair', 1.3, 2.28, 0.42, 0.42),
        item('chair', 1.3, 3.48, 0.42, 0.42, 'south'),
        item('chair', 1.85, 2.28, 0.42, 0.42),
        item('chair', 1.85, 3.48, 0.42, 0.42, 'south'),
        item('bed', 4.95, 0.15, 1.4, 1.95),
        item('wardrobe', 6.55, 0.35, 0.55, 1.7, 'east'),
        item('bed', 6.15, 4.2, 0.95, 1.85),
        item('desk', 4.75, 5.56, 1.2, 0.52, 'south'),
        item('chair', 5.1, 5.05, 0.42, 0.42),
        item('counter', 0.1, 5.5, 2.1, 0.6, 'south'),
        item('counter', 0.1, 4.12, 0.55, 1.35, 'west'),
        item('basin', 6.6, 2.72, 0.45, 0.4),
        item('toilet', 6.5, 3.55, 0.6, 0.4, 'east'),
        item('shower', 5.6, 3.42, 0.8, 0.62),
      ],
    },
  ],
};
