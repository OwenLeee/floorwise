export interface Place {
  lat: number;
  lng: number;
}

/** What the page needs from a map. The live map and the drawn map both provide it. */
export interface MapEngine {
  /** Pixels from the top left corner of the map. */
  toScreen(place: Place): readonly [left: number, top: number];
  /** Shows all of these places. */
  fit(places: readonly Place[]): void;
  /** Shows one place in its neighbourhood. */
  focus(place: Place): void;
  zoomBy(steps: 1 | -1): void;
  dispose(): void;
}

export interface MapEngineOptions {
  container: HTMLElement;
  /** Called after every change, so that the pins can follow. */
  onMove: () => void;
  /** Let the page scroll when one finger moves up or down over the map. */
  pageScrolls: boolean;
}

/** Free space round the pins, in pixels. There is more at the top, for the city name. */
export const PIN_PADDING = { top: 84, right: 100, bottom: 56, left: 75 };
