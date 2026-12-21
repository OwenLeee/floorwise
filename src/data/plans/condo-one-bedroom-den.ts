import type { FloorPlan } from '../types';
import { casement, door, gap, inside, item, outside, room, sliding } from './builders';

/** A Vancouver one-bedroom with a den, laundry and walk-in closet. */
export const condoOneBedroomDen: FloorPlan = {
  id: 'condo-one-bedroom-den',
  storeys: [
    {
      width: 7.6,
      depth: 8.4,
      balconies: [{ x: 0.2, y: -1.9, width: 3.6, depth: 1.8 }],
      walls: [
        outside([0, 0], [7.6, 0], sliding(0.6, 2.4), casement(4.8, 2.2)),
        outside([7.6, 0], [7.6, 8.4], casement(1, 1.6), casement(5.6, 0.7)),
        outside([0, 8.4], [7.6, 8.4], door(3.75, 0.9, { swing: -1 })),
        outside([0, 0], [0, 8.4], casement(1.3, 2), casement(5.6, 1.3)),
        inside([4.2, 0], [4.2, 5.1], door(2.7, 0.75, { hinge: 'end' }), gap(3.95, 0.9)),
        inside([4.2, 3.6], [7.6, 3.6], gap(1.75, 0.8)),
        inside([5.6, 3.6], [5.6, 5.1]),
        inside([4.2, 5.1], [7.6, 5.1]),
        inside([5, 5.1], [5, 8.4], door(0.3, 0.75), gap(2.1, 0.9)),
        inside([5, 6.9], [7.6, 6.9]),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 4.2, 4.4),
        room('Bedroom', 'sleeping', 4.2, 0, 3.4, 3.6),
        room('Kitchen', 'kitchen', 0, 4.4, 4.2, 4),
        room('Den', 'living', 5, 6.9, 2.6, 1.5),
        room('Bathroom', 'bathroom', 5, 5.1, 2.6, 1.8),
        room('Walk-in closet', 'storage', 5.6, 3.6, 2, 1.5),
        room('Laundry', 'storage', 4.2, 3.6, 1.4, 1.5),
        room('Hall', 'hall', 4.2, 5.1, 0.8, 3.3),
      ],
      furniture: [
        item('sofa', 0.15, 1.2, 0.95, 2.3, 'west'),
        item('coffee-table', 1.6, 1.7, 0.65, 1.2),
        item('tv-unit', 3.76, 0.7, 0.36, 1.7, 'east'),
        item('plant', 0.25, 0.3, 0.42, 0.42),
        item('bed', 5.1, 0.15, 1.6, 2.1),
        item('fridge', 0.1, 4.5, 0.72, 0.74, 'west'),
        item('counter', 0.1, 5.28, 0.65, 3, 'west'),
        item('island', 1.6, 5.3, 0.9, 2),
        item('stool', 2.58, 5.55, 0.36, 0.36),
        item('stool', 2.58, 6.3, 0.36, 0.36),
        item('desk', 6.95, 7.05, 0.55, 1.2, 'east'),
        item('chair', 6.42, 7.42, 0.42, 0.42, 'west'),
        item('bath', 6.78, 5.2, 0.74, 1.6),
        item('vanity', 5.75, 6.36, 0.95, 0.46, 'south'),
        item('toilet', 6, 5.2, 0.4, 0.62),
        item('clothes-rail', 5.7, 4.55, 1.8, 0.48, 'south'),
        item('washer', 4.85, 4.15, 0.66, 0.66, 'east'),
      ],
    },
  ],
};
