import type { FloorPlan } from '../types';
import { bay, casement, door, inside, item, outside, room } from './builders';

/** A Hong Kong studio: one room, with the kitchen and bathroom in a corner. */
export const oneRoomStudio: FloorPlan = {
  id: 'one-room-studio',
  storeys: [
    {
      width: 5.6,
      depth: 4,
      walls: [
        outside([0, 0], [5.6, 0], casement(0.4, 0.8), bay(2.2, 2.6)),
        outside([5.6, 0], [5.6, 4]),
        outside([0, 4], [5.6, 4], door(1.95, 0.9, { swing: -1 })),
        outside([0, 0], [0, 4], casement(2.8, 0.6)),
        inside([0, 2.2], [1.6, 2.2]),
        inside([1.6, 2.2], [1.6, 4], door(0.15, 0.7, { swing: -1, hinge: 'end' })),
      ],
      rooms: [
        room('Main room', 'living', 1.6, 0, 4, 4),
        room('Kitchen', 'kitchen', 0, 0, 1.6, 2.2, { stand: [2.9, 1.7], lookAt: [0.3, 0.6] }),
        room('Bathroom', 'bathroom', 0, 2.2, 1.6, 1.8),
      ],
      furniture: [
        item('bed', 4, 0.15, 1.45, 2.05),
        item('wardrobe', 4.95, 2.45, 0.55, 1.45, 'east'),
        item('table', 2.15, 0.75, 0.8, 0.8),
        item('chair', 2.35, 1.6, 0.42, 0.42, 'south'),
        item('counter', 0.1, 0.1, 0.6, 2, 'west'),
        item('toilet', 0.12, 3.3, 0.62, 0.4, 'west'),
        item('basin', 0.12, 2.32, 0.4, 0.5, 'west'),
        item('shower', 0.85, 3.15, 0.7, 0.78),
      ],
    },
  ],
};
