import type { MapEngine } from './engine';

export type MapStatus = 'loading' | 'live' | 'drawn' | 'none';

interface MapSources {
  /** Rejects if the live map cannot start. Calls `onLost` if it stops working later. */
  live: (onLost: () => void) => Promise<MapEngine>;
  drawn: () => Promise<MapEngine>;
  /** Called with every change. There is no engine while a map loads, or when both have failed. */
  show: (engine: MapEngine | undefined, status: MapStatus) => void;
}

/** Shows the live map, or the drawn one if the live one fails at any time. Returns a way to stop. */
export function showMap({ live, drawn, show }: MapSources): () => void {
  let stopped = false;
  let current: MapEngine | undefined;

  const use = (next: MapEngine, status: MapStatus) => {
    if (stopped) next.dispose();
    else {
      current = next;
      show(next, status);
    }
  };
  const draw = () =>
    drawn().then(
      (engine) => use(engine, 'drawn'),
      () => {
        if (!stopped) show(undefined, 'none');
      },
    );
  const onLost = () => {
    if (stopped) return;
    const old = current;
    current = undefined;
    // The page lets go of the old map first, so that nothing asks it for a pin's place.
    show(undefined, 'loading');
    old?.dispose();
    draw();
  };

  live(onLost).then(
    (engine) => use(engine, 'live'),
    (error) => {
      if (stopped) return;
      console.info(`Showing the drawn map instead of the live one. ${error}`);
      draw();
    },
  );
  return () => {
    stopped = true;
    current?.dispose();
  };
}
