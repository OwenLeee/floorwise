import type { Furniture, FurnitureKind } from '../data/types';

/** What a box is made of. The model has one material for each. */
export type Finish = 'card' | 'fabric' | 'dark' | 'pale' | 'glass';

/** A box in the model: x and z lie on the plan, y is height above the floor. */
export interface Box {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  finish: Finish;
}

type AddBox = (
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  finish?: Finish,
) => void;

export const STOREY_HEIGHT = 2.9;

/** Four square legs under a top. */
function legs(add: AddBox, w: number, d: number, inset: number, size: number, height: number) {
  const far = inset + size;
  for (const [x, z] of [
    [inset, inset],
    [w - far, inset],
    [inset, d - far],
    [w - far, d - far],
  ] as const) {
    add(x, 0, z, size, height, size);
  }
}

/** The other arm of a kitchen: a counter with no hob and no sink. */
function worktop(add: AddBox, w: number, d: number) {
  add(0, 0, 0, w, 0.86, d);
  add(0, 0.86, 0, w, 0.04, d);
}

/** Each piece is drawn with its back to the top edge; `furnitureBoxes` turns it round. */
const shapes: Record<FurnitureKind, (add: AddBox, w: number, d: number) => void> = {
  bed(add, w, d) {
    add(0, 0, 0, w, 0.3, d);
    add(0.04, 0.3, 0.45, w - 0.08, 0.16, d - 0.5, 'fabric');
    add(0.04, 0.3, 0.05, w - 0.08, 0.13, 0.42);
    add(0, 0, 0, w, 0.85, 0.06);
    const pillows = w > 1.3 ? 2 : 1;
    const pillow = (w - 0.24) / pillows - 0.05;
    for (let i = 0; i < pillows; i++) {
      add(0.12 + i * (pillow + 0.05), 0.43, 0.1, pillow, 0.1, 0.32);
    }
  },
  sofa(add, w, d) {
    const cushion = (w - 0.42) / 2;
    add(0, 0, 0, w, 0.4, d);
    add(0, 0.4, 0, w, 0.38, 0.22);
    add(0, 0.4, 0, 0.18, 0.2, d);
    add(w - 0.18, 0.4, 0, 0.18, 0.2, d);
    add(0.2, 0.4, 0.24, cushion, 0.1, d - 0.28, 'fabric');
    add(0.22 + cushion, 0.4, 0.24, cushion, 0.1, d - 0.28, 'fabric');
  },
  table(add, w, d) {
    add(0, 0.67, 0, w, 0.05, d);
    legs(add, w, d, 0.05, 0.05, 0.67);
  },
  'coffee-table'(add, w, d) {
    add(0, 0.31, 0, w, 0.05, d);
    legs(add, w, d, 0.05, 0.05, 0.31);
  },
  desk(add, w, d) {
    add(0, 0.68, 0, w, 0.05, d);
    add(0, 0, 0, 0.05, 0.68, d);
    add(w - 0.4, 0, 0, 0.4, 0.68, d);
    add(w / 2 - 0.3, 0.73, 0.08, 0.6, 0.36, 0.04, 'dark');
  },
  chair(add, w, d) {
    add(0, 0.4, 0, w, 0.05, d, 'fabric');
    add(0, 0.45, 0, w, 0.4, 0.05, 'fabric');
    legs(add, w, d, 0, 0.04, 0.4);
  },
  stool(add, w, d) {
    add(0, 0.62, 0, w, 0.05, d, 'fabric');
    legs(add, w, d, 0, 0.04, 0.62);
  },
  wardrobe(add, w, d) {
    add(0, 0, 0, w / 2 - 0.01, 1.95, d);
    add(w / 2 + 0.01, 0, 0, w / 2 - 0.01, 1.95, d);
  },
  'tv-unit'(add, w, d) {
    add(0, 0, 0, w, 0.42, d);
    add(w * 0.2, 0.46, d * 0.3, w * 0.6, 0.62, 0.05, 'dark');
  },
  worktop,
  counter(add, w, d) {
    worktop(add, w, d);
    if (w > 1.5) {
      add(w * 0.12, 0.9, 0.12, 0.5, 0.012, d - 0.24, 'dark');
      add(w * 0.62, 0.9, 0.14, 0.5, 0.012, d - 0.26, 'pale');
    }
  },
  island(add, w, d) {
    add(0.05, 0, 0.05, w - 0.1, 0.88, d - 0.1);
    add(0, 0.88, 0, w, 0.05, d);
    add(w * 0.22, 0.93, d * 0.36, w * 0.5, 0.012, d * 0.24, 'pale');
  },
  fridge(add, w, d) {
    add(0, 0, 0, w, 1.8, d);
  },
  toilet(add, w, d) {
    add(0, 0, 0, w, 0.8, 0.2);
    add(0.04, 0, 0.2, w - 0.08, 0.4, d - 0.2);
  },
  basin(add, w, d) {
    add(0, 0.5, 0, w, 0.32, d);
    add(0.07, 0.82, 0.1, w - 0.14, 0.012, d - 0.17, 'pale');
  },
  vanity(add, w, d) {
    add(0, 0.1, 0, w, 0.72, d);
    add(0, 0.82, 0, w, 0.04, d);
    add(w / 2 - 0.2, 0.86, 0.08, 0.4, 0.012, d - 0.16, 'pale');
  },
  bath(add, w, d) {
    add(0, 0, 0, w, 0.55, d);
    add(0.1, 0.52, 0.1, w - 0.2, 0.035, d - 0.2, 'pale');
  },
  shower(add, w, d) {
    add(0, 0, 0, w, 0.08, d, 'pale');
    add(w - 0.03, 0.08, 0, 0.03, 1.8, d * 0.6, 'glass');
  },
  washer(add, w, d) {
    add(0, 0, 0, w, 0.86, d);
    add(0.12, 0.2, d, w - 0.24, w - 0.24, 0.012, 'dark');
  },
  'clothes-rail'(add, w, d) {
    add(0, 1.7, 0, w, 0.04, d);
    for (let i = 0; i < Math.floor(w / 0.16); i++) {
      add(0.06 + i * 0.16, 0.75, 0.06, 0.05, 0.9, d - 0.12, i % 3 ? 'card' : 'fabric');
    }
  },
  plant(add, w, d) {
    add(w * 0.22, 0, d * 0.22, w * 0.56, 0.32, d * 0.56);
    add(0, 0.36, 0, w, 0.5, d, 'fabric');
    add(w * 0.15, 0.86, d * 0.15, w * 0.7, 0.3, d * 0.7, 'fabric');
  },
  stairs(add, w, d) {
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const height = (STOREY_HEIGHT * (i + 1)) / steps - 0.02;
      add(0, 0, d - ((i + 1) * d) / steps, w, height, d / steps);
    }
  },
};

/** The boxes that make up a piece, placed on the plan. The 2D drawing uses the same ones. */
export function furnitureBoxes(piece: Furniture): Box[] {
  const sideways = piece.back === 'east' || piece.back === 'west';
  const w = sideways ? piece.depth : piece.width;
  const d = sideways ? piece.width : piece.depth;
  const boxes: Box[] = [];
  shapes[piece.kind](
    (x, y, z, width, height, depth, finish = 'card') => {
      const turned = {
        north: { x, z, width, depth },
        east: { x: d - z - depth, z: x, width: depth, depth: width },
        south: { x: w - x - width, z: d - z - depth, width, depth },
        west: { x: z, z: w - x - width, width: depth, depth: width },
      }[piece.back];
      boxes.push({
        ...turned,
        x: piece.x + turned.x,
        z: piece.y + turned.z,
        y,
        height,
        finish,
      });
    },
    w,
    d,
  );
  return boxes;
}
