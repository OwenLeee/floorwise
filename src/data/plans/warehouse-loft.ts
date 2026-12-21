import type { FloorPlan } from '../types';
import { casement, door, gap, inside, item, outside, railing, room } from './builders';

/** A two-storey loft: a double-height living room with the bedroom on a platform. */
export const warehouseLoft: FloorPlan = {
  id: 'warehouse-loft',
  storeys: [
    {
      name: 'Main floor',
      width: 6.2,
      depth: 9.4,
      walls: [
        outside([0, 0], [6.2, 0], casement(0.5, 2.3), casement(3.3, 2.3)),
        outside([6.2, 0], [6.2, 9.4]),
        outside([0, 9.4], [6.2, 9.4], door(2.7, 0.95, { swing: -1 })),
        outside([0, 0], [0, 9.4], casement(1.2, 2.4), casement(6, 1.4)),
        inside([4, 7], [4, 9.4], door(0.3, 0.75)),
        inside([4, 7], [6.2, 7]),
      ],
      rooms: [
        room('Living room', 'living', 0, 0, 6.2, 5.2),
        room('Kitchen', 'kitchen', 0, 5.2, 4, 4.2),
        room('Bathroom and laundry', 'bathroom', 4, 7, 2.2, 2.4),
        room('Hall', 'hall', 4, 5.2, 2.2, 1.8),
      ],
      furniture: [
        item('sofa', 1.1, 3.6, 2.3, 0.95, 'south'),
        item('coffee-table', 1.6, 2.4, 1.25, 0.65),
        item('plant', 0.3, 0.35, 0.5, 0.5),
        item('table', 2.2, 0.45, 1.6, 0.85),
        item('chair', 2.45, 1.36, 0.42, 0.42, 'south'),
        item('chair', 3.2, 1.36, 0.42, 0.42, 'south'),
        item('stairs', 5.15, 1.5, 0.95, 3.75, 'south'),
        item('fridge', 0.1, 5.22, 0.74, 0.76, 'west'),
        item('counter', 0.1, 6.02, 0.65, 3.23, 'west'),
        item('island', 1.6, 5.9, 0.95, 2),
        item('stool', 2.62, 6.15, 0.36, 0.36),
        item('stool', 2.62, 6.9, 0.36, 0.36),
        item('washer', 5.45, 7.12, 0.66, 0.66, 'east'),
        item('toilet', 5.48, 7.88, 0.6, 0.4, 'east'),
        item('shower', 5, 8.4, 1.1, 0.9),
        item('vanity', 4.12, 8.82, 0.8, 0.48, 'south'),
      ],
    },
    {
      name: 'Loft',
      width: 6.2,
      depth: 9.4,
      walls: [
        outside([0, 0], [6.2, 0], casement(0.5, 2.3), casement(3.3, 2.3)),
        outside([6.2, 0], [6.2, 9.4]),
        outside([0, 9.4], [6.2, 9.4]),
        outside([0, 0], [0, 9.4], casement(1.2, 2.4), casement(6.4, 1.2)),
        railing([0, 5.2], [5.1, 5.2]),
        inside([3.9, 7.6], [3.9, 9.4], gap(0.3, 0.85)),
        inside([3.9, 7.6], [6.2, 7.6]),
      ],
      rooms: [
        room('Open below', 'void', 0, 0, 6.2, 5.2),
        room('Loft bedroom', 'sleeping', 0, 5.2, 3.9, 4.2),
        room('Landing', 'hall', 3.9, 5.2, 2.3, 2.4),
        room('Walk-in closet', 'storage', 3.9, 7.6, 2.3, 1.8),
      ],
      furniture: [
        item('bed', 1.1, 7.15, 1.8, 2.12, 'south'),
        item('desk', 5.45, 5.95, 0.6, 1.4, 'east'),
        item('chair', 4.95, 6.42, 0.42, 0.42, 'west'),
        item('clothes-rail', 4.2, 8.82, 1.85, 0.48, 'south'),
        item('plant', 0.25, 5.4, 0.42, 0.42),
      ],
    },
  ],
};
