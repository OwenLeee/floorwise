import type { FloorPlan } from '../types';
import { bay, casement, door, inside, item, outside, room } from './builders';

/** A Hong Kong family flat: three bedrooms off a ninety-centimetre corridor. */
export const estateThreeBedroom: FloorPlan = {
  id: 'estate-three-bedroom',
  storeys: [
    {
      width: 8.8,
      depth: 7.2,
      walls: [
        outside([0, 0], [8.8, 0], bay(0.8, 2.4), bay(4.75, 1.2), bay(7.05, 1.2)),
        outside([8.8, 0], [8.8, 7.2], bay(4.9, 1.6)),
        outside(
          [0, 7.2],
          [8.8, 7.2],
          door(2.9, 0.9, { swing: -1 }),
          casement(4.7, 0.6),
          casement(6.5, 1.6),
        ),
        outside([0, 0], [0, 7.2], casement(1.2, 1.8), casement(5.3, 1)),
        inside([4.2, 0], [4.2, 2.9]),
        inside([6.5, 0], [6.5, 2.9]),
        inside(
          [4.2, 2.9],
          [8.8, 2.9],
          door(1.35, 0.75, { swing: -1 }),
          door(2.45, 0.75, { swing: -1 }),
        ),
        inside([4.2, 3.8], [8.8, 3.8], door(0.5, 0.65), door(1.8, 0.75)),
        inside([4.2, 3.8], [4.2, 7.2]),
        inside([5.8, 3.8], [5.8, 7.2]),
        inside([0, 4.5], [2.5, 4.5]),
        inside([2.5, 4.5], [2.5, 7.2], door(0.25, 0.75)),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 4.2, 4.5),
        room('Main bedroom', 'sleeping', 5.8, 3.8, 3, 3.4),
        room('Second bedroom', 'sleeping', 6.5, 0, 2.3, 2.9),
        room('Third bedroom', 'sleeping', 4.2, 0, 2.3, 2.9),
        room('Kitchen', 'kitchen', 0, 4.5, 2.5, 2.7),
        room('Bathroom', 'bathroom', 4.2, 3.8, 1.6, 3.4),
        room('Hall', 'hall', 2.5, 4.5, 1.7, 2.7),
        room('Corridor', 'hall', 4.2, 2.9, 4.6, 0.9),
      ],
      furniture: [
        item('sofa', 0.15, 0.6, 0.9, 2.2, 'west'),
        item('coffee-table', 1.45, 1.1, 0.55, 1.1),
        item('tv-unit', 3.78, 0.5, 0.34, 2.1, 'east'),
        item('table', 1.4, 3.12, 1.4, 0.8),
        item('chair', 1.55, 2.68, 0.42, 0.42),
        item('chair', 1.55, 3.94, 0.42, 0.42, 'south'),
        item('chair', 2.2, 2.68, 0.42, 0.42),
        item('chair', 2.2, 3.94, 0.42, 0.42, 'south'),
        item('bed', 4.35, 0.15, 1, 1.95),
        item('wardrobe', 5.9, 0.3, 0.5, 1.3, 'east'),
        item('bed', 7.7, 0.15, 1, 1.95),
        item('desk', 6.6, 0.2, 0.52, 1.2, 'west'),
        item('bed', 6.75, 5.1, 1.5, 2, 'south'),
        item('wardrobe', 8.15, 3.9, 0.55, 0.9, 'east'),
        item('counter', 0.1, 6.5, 2.3, 0.6, 'south'),
        item('worktop', 0.1, 4.62, 0.58, 1.85, 'west'),
        item('basin', 4.3, 4.72, 0.42, 0.55, 'west'),
        item('toilet', 4.32, 5.5, 0.6, 0.4, 'west'),
        item('bath', 4.3, 6.35, 1.4, 0.75),
      ],
    },
  ],
};
