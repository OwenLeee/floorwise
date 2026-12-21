import { Map as LiveMap, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { FAILURES_ALLOWED, PATIENCE } from './config';
import { type MapEngine, type MapEngineOptions, PIN_PADDING, type Place } from './engine';
import { mapStyle } from './style';

// A worker from our own address keeps `blob:` out of the content security policy.
setWorkerUrl(workerUrl);

interface LiveMapOptions extends MapEngineOptions {
  places: readonly Place[];
  /** Tiles stopped arriving after the map was already on show. */
  onLost: () => void;
}

const boundsOf = (places: readonly Place[]): [[number, number], [number, number]] => {
  const lats = places.map((place) => place.lat);
  const lngs = places.map((place) => place.lng);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
};

/** Resolves once the map is fully drawn. Rejects if it is slow or its tiles do not arrive. */
export function createLiveMap(options: LiveMapOptions): Promise<MapEngine> {
  const { container, onMove, onLost, pageScrolls, places } = options;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const framing = { padding: PIN_PADDING, maxZoom: 13.5, animate: false };
  const map = new LiveMap({
    container,
    style: mapStyle,
    bounds: boundsOf(places),
    fitBoundsOptions: framing,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    // On a page that scrolls, it takes two fingers to move the map.
    cooperativeGestures: pageScrolls,
    // The wheel scrolls the page. Hold ctrl or cmd to zoom with it.
    scrollZoom: false,
    keyboard: false,
    fadeDuration: still ? 0 : 200,
  });
  map.touchZoomRotate.disableRotation();
  // The section round the map has the name, and the buttons and pins do the work.
  const canvas = map.getCanvas();
  canvas.removeAttribute('aria-label');
  canvas.setAttribute('role', 'presentation');
  canvas.removeAttribute('tabindex');

  const zoomWithKey = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const box = container.getBoundingClientRect();
    const around = map.unproject([event.clientX - box.left, event.clientY - box.top]);
    map.zoomTo(map.getZoom() - event.deltaY * 0.012, { around, animate: false });
  };
  container.addEventListener('wheel', zoomWithKey, { passive: false });
  map.on('move', onMove);
  map.on('resize', onMove);

  const engine: MapEngine = {
    toScreen({ lat, lng }) {
      const { x, y } = map.project([lng, lat]);
      return [x, y];
    },
    fit(next) {
      if (next.length > 0) map.fitBounds(boundsOf(next), framing);
    },
    focus({ lat, lng }) {
      map.jumpTo({ center: [lng, lat], zoom: 12.6 });
    },
    zoomBy(steps) {
      map.zoomTo(map.getZoom() + steps * 0.6, { animate: !still, duration: 250 });
    },
    dispose() {
      container.removeEventListener('wheel', zoomWithKey);
      map.remove();
    },
  };

  return new Promise((resolve, reject) => {
    let ready = false;
    let failures = 0;
    const giveUp = (reason: string) => {
      clearTimeout(timer);
      if (ready) onLost();
      else {
        engine.dispose();
        reject(new Error(reason));
      }
      ready = false;
      failures = Number.NEGATIVE_INFINITY;
    };
    const timer = setTimeout(() => giveUp('The live map was too slow'), PATIENCE);
    map.on('error', (event) => {
      failures += 1;
      // An error about the source itself, not one tile, means there is no list of tiles at all.
      const noTileList = 'sourceId' in event && !('tile' in event && event.tile);
      if (noTileList || failures >= FAILURES_ALLOWED) giveUp('No tiles arrived');
    });
    map.on('data', (event) => {
      if (event.dataType === 'source' && 'tile' in event && event.tile) {
        failures = Math.min(failures, 0);
      }
    });
    map.once('load', () => {
      if (failures > 0 || failures === Number.NEGATIVE_INFINITY) return;
      clearTimeout(timer);
      ready = true;
      resolve(engine);
    });
  });
}
