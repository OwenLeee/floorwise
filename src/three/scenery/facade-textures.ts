import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Facade } from '../../data/types';
import { Dice } from './random';

/** Openings along each side of a texture tile. */
export const OPENINGS = 8;

type Sheet = Exclude<Facade, 'house'>;
const sheets = new Map<string, CanvasTexture>();

/** Houses borrow the brick sheet. */
const sheetFor = (facade: Facade): Sheet => (facade === 'house' ? 'brick' : facade);

/** A tile of windows: one sheet for the building by day, and one with only the lit windows. */
export function facadeTexture(facade: Facade, lit: boolean): CanvasTexture {
  const sheet = sheetFor(facade);
  const key = `${sheet}-${lit}`;
  const known = sheets.get(key);
  if (known) return known;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  if (context) {
    context.scale(2, 2);
    context.fillStyle = lit ? '#000' : '#fff';
    context.fillRect(0, 0, 128, 128);
    const dice = new Dice('', SEEDS[sheet]);
    for (let column = 0; column < OPENINGS; column++) {
      for (let row = 0; row < OPENINGS; row++) {
        const draw = lit ? drawLitWindow : drawWindow;
        draw(context, sheet, column * 16, row * 16, dice.roll());
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  sheets.set(key, texture);
  return texture;
}

const SEEDS: Record<Sheet, number> = { estate: 159, glass: 390, brick: 390 };
const ink = (alpha: number) => `rgba(23,25,59,${alpha})`;

function drawWindow(
  context: CanvasRenderingContext2D,
  sheet: Sheet,
  x: number,
  y: number,
  roll: number,
): void {
  if (sheet === 'glass') {
    context.fillStyle = ink(0.2 + roll * 0.16);
    context.fillRect(x + 1, y + 4, 14, 10);
    return;
  }
  context.fillStyle = ink(0.42 + roll * 0.2);
  context.fillRect(x + 4, y + 4, 8, sheet === 'estate' ? 7 : 9);
  if (sheet === 'brick') {
    context.fillStyle = ink(0.16);
    context.fillRect(x, y + 15, 16, 1);
  } else if (roll < 0.5) {
    context.fillStyle = ink(0.2);
    context.fillRect(x + 4, y + 12, 8, 3);
  }
}

function drawLitWindow(
  context: CanvasRenderingContext2D,
  sheet: Sheet,
  x: number,
  y: number,
  roll: number,
): void {
  if (roll >= 0.25) return;
  context.fillStyle = roll < 0.06 ? '#fff3d6' : roll < 0.2 ? '#ffcf78' : '#e9a24e';
  if (sheet === 'glass') context.fillRect(x + 1, y + 4, 14, 9);
  else context.fillRect(x + 4, y + 4, 8, 8);
}
