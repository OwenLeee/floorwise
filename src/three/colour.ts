import { Color, type ColorRepresentation } from 'three';

export const INK = '#17193b';
export const WHITE = '#ffffff';

/** `amount` 0 is all `from`, 1 is all `to`. */
export const blend = (from: ColorRepresentation, to: ColorRepresentation, amount: number): Color =>
  new Color(from).lerp(new Color(to), amount);
export const lerp = (from: number, to: number, amount: number): number =>
  from + (to - from) * amount;
/** Slow at both ends. */
export const ease = (t: number): number => t * t * (3 - 2 * t);
