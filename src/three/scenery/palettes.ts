import type { PaletteName } from '../../data/types';

export const palettes: Record<PaletteName, readonly string[]> = {
  estate: ['#f4b9a4', '#f6d98f', '#a8dcc4', '#efe9df', '#f3b9c8', '#bdd5ee', '#f0c9a0'],
  weathered: ['#e8dcc4', '#dcc9ae', '#cfd8cf', '#ead0bd'],
  glass: ['#cfe4ec', '#dfe9f0', '#b7d3de', '#c9dcd4'],
  brick: ['#c8866a', '#b06f58', '#d9b08f', '#a8705f'],
  timber: ['#efe3c6', '#a5c6b8', '#dc9480', '#8daccb', '#f2efe8', '#c8b0d6'],
};

export const PAPER_WHITE = '#fffdf6';
export const WATER = '#6fc3dc';
export const LAMPLIGHT = '#ffd27d';
/** Dark glass in cars, trams and cabins by day. */
export const DARK_GLASS = '#2c3158';
