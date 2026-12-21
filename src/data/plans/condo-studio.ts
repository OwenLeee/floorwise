import type { FloorPlan } from '../types';
import { casement, door, gap, inside, item, outside, room, sliding } from './builders';

/** A Vancouver studio: one long room from the door to the balcony. */
export const condoStudio: FloorPlan = {
  id: 'condo-studio',
  storeys: [
    {
      width: 5.6,
      depth: 8.2,
      balconies: [{ x: 0.2, y: -1.7, width: 2.6, depth: 1.6 }],
      walls: [
        outside([0, 0], [5.6, 0], sliding(0.5, 2), casement(3, 2.2)),
        outside([5.6, 0], [5.6, 8.2]),
        outside([0, 8.2], [5.6, 8.2], door(2.4, 0.9, { swing: -1 })),
        outside([0, 0], [0, 8.2], casement(1, 1.6)),
        inside([3.5, 4.9], [3.5, 8.2], door(1.05, 0.75)),
        inside([3.5, 4.9], [5.6, 4.9], gap(0.1, 0.85), gap(1.15, 0.85)),
        inside([3.5, 5.75], [5.6, 5.75]),
        inside([4.55, 4.9], [4.55, 5.75]),
      ],
      rooms: [
        room('Living and sleeping', 'living', 0, 0, 5.6, 4.9),
        room('Kitchen', 'kitchen', 0, 4.9, 3.5, 3.3),
        room('Bathroom', 'bathroom', 3.5, 5.75, 2.1, 2.45),
        room('Laundry', 'storage', 3.5, 4.9, 1.05, 0.85),
        room('Closet', 'storage', 4.55, 4.9, 1.05, 0.85),
      ],
      furniture: [
        item('bed', 3.42, 1.3, 2.05, 1.55, 'east'),
        item('sofa', 0.15, 2.3, 0.92, 1.9, 'west'),
        item('coffee-table', 1.45, 2.75, 0.55, 1),
        item('plant', 0.2, 0.35, 0.4, 0.4),
        item('fridge', 0.1, 4.95, 0.7, 0.72, 'west'),
        item('counter', 0.1, 5.7, 0.64, 2.4, 'west'),
        item('island', 1.5, 5.35, 0.75, 1.6),
        item('stool', 2.32, 5.55, 0.36, 0.36),
        item('stool', 2.32, 6.3, 0.36, 0.36),
        item('washer', 3.65, 5.02, 0.66, 0.62, 'south'),
        item('clothes-rail', 4.64, 5.2, 0.86, 0.46, 'south'),
        item('vanity', 4.35, 5.86, 1.1, 0.48),
        item('toilet', 4.9, 6.6, 0.6, 0.4, 'east'),
        item('bath', 3.62, 7.35, 1.85, 0.76),
      ],
    },
  ],
};
