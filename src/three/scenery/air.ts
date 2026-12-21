import type { Color } from 'three';
import { blend } from '../colour';

export interface Air {
  sky: Color;
  /** The band of haze at the horizon. Far things fade towards it. */
  low: Color;
  ground: Color;
}

/** Sky and ground are shades of the home's own paint, by day and at dusk. */
export function airAround(paint: string, evening: boolean): Air {
  if (evening) {
    return {
      sky: blend(paint, '#171a48', 0.93),
      low: blend(blend(paint, '#ff9a70', 0.8), '#33316e', 0.5),
      ground: blend(paint, '#14163c', 0.88),
    };
  }
  return {
    sky: blend(paint, '#ffffff', 0.22),
    low: blend(paint, '#ffffff', 0.84),
    ground: blend(paint, '#ffffff', 0.5),
  };
}
