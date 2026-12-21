/** The only outside address the site talks to. It is also listed in `vercel.json`. */
export const TILE_SOURCE = 'https://tiles.openfreemap.org/planet';
export const TILE_FONTS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

/** Show the drawn map if the live one is not ready after this long, in milliseconds. */
export const PATIENCE = 4000;
/** Tiles that may fail in a row before the drawn map takes over. */
export const FAILURES_ALLOWED = 2;
