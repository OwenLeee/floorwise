import type { CityId } from '../data/types';
import hongKong from './drawn/hong-kong.json?url';
import vancouver from './drawn/vancouver.json?url';
import { type MapEngine, type MapEngineOptions, PIN_PADDING, type Place } from './engine';

/**
 * A simple map from our own server, for when the live tiles fail, are slow, or cannot be drawn.
 * The shapes come from OpenStreetMap at one level of detail.
 */
interface DrawnCity {
  z: number;
  x0: number;
  y0: number;
  water: string;
  green: string;
  road: string;
  road2: string;
  rail: string;
}

const files: Record<CityId, string> = { 'hong-kong': hongKong, vancouver };
/** Units that one map tile covers in the drawing. */
const TILE = 1024;

export async function createDrawnMap(
  city: CityId,
  { container, onMove, pageScrolls }: MapEngineOptions,
): Promise<MapEngine> {
  const response = await fetch(files[city]);
  if (!response.ok) throw new Error(`The drawn map did not load: ${response.status}`);
  const shapes = (await response.json()) as DrawnCity;
  const water = new Path2D(shapes.water);
  const green = new Path2D(shapes.green);
  const motorways = new Path2D(shapes.road);
  const streets = new Path2D(shapes.road2);
  const rail = new Path2D(shapes.rail);

  const canvas = document.createElement('canvas');
  canvas.className = `absolute inset-0 size-full cursor-grab active:cursor-grabbing ${pageScrolls ? 'touch-pan-y' : 'touch-none'}`;
  container.append(canvas);
  const context = canvas.getContext('2d');
  const listeners = new AbortController();
  const { signal } = listeners;

  let width = container.clientWidth;
  let height = container.clientHeight;
  let scale = 1;
  let centre: readonly [number, number] = [0, 0];
  let request = 0;
  let reframe = () => {};

  /** Web Mercator, in drawing units. */
  const toDrawing = ({ lat, lng }: Place): readonly [number, number] => {
    const tiles = 2 ** shapes.z;
    const angle = (lat * Math.PI) / 180;
    const across = ((lng + 180) / 360) * tiles;
    const down = ((1 - Math.log(Math.tan(angle) + 1 / Math.cos(angle)) / Math.PI) / 2) * tiles;
    return [(across - shapes.x0) * TILE, (down - shapes.y0) * TILE];
  };

  const draw = () => {
    request = 0;
    if (!context || !width) return;
    const density = Math.min(devicePixelRatio || 1, 2);
    context.setTransform(density, 0, 0, density, 0, 0);
    context.fillStyle = '#f7f8fb';
    context.fillRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.scale(scale, scale);
    context.translate(-centre[0], -centre[1]);
    context.lineJoin = 'round';
    context.fillStyle = '#d8ead9';
    context.fill(green);
    context.fillStyle = '#c9dfec';
    context.fill(water);
    const line = (path: Path2D, colour: string, thickness: number) => {
      context.strokeStyle = colour;
      context.lineWidth = thickness / scale;
      context.stroke(path);
    };
    line(streets, '#d3d6e2', 1);
    line(motorways, '#b3b8cc', 2);
    line(rail, '#17193b55', 1.2);
  };
  const changed = () => {
    onMove();
    if (!request) request = requestAnimationFrame(draw);
  };

  const zoomAt = (factor: number, x = width / 2, y = height / 2) => {
    const next = Math.max(0.13, Math.min(3, scale * factor));
    const across = centre[0] + (x - width / 2) / scale;
    const down = centre[1] + (y - height / 2) / scale;
    scale = next;
    centre = [across - (x - width / 2) / scale, down - (y - height / 2) / scale];
    changed();
  };

  const measure = () => {
    const before = height;
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width) return;
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * density;
    canvas.height = height * density;
    if (Math.abs(before - height) > 80) reframe();
    changed();
  };
  const observer = new ResizeObserver(measure);
  observer.observe(container);

  const pointers = new Map<number, readonly [number, number]>();
  let pinch = 0;
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      canvas.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  const release = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    pinch = 0;
  };
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener(
    'pointermove',
    (event) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      const [a, b] = [...pointers.values()];
      if (pointers.size === 2 && a && b) {
        const spread = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomAt(spread / pinch);
        pinch = spread;
        return;
      }
      centre = [
        centre[0] - (event.clientX - last[0]) / scale,
        centre[1] - (event.clientY - last[1]) / scale,
      ];
      changed();
    },
    { signal },
  );
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomAt(Math.exp(-event.deltaY * 0.01), event.offsetX, event.offsetY);
    },
    { signal, passive: false },
  );

  const engine: MapEngine = {
    toScreen(place) {
      const [x, y] = toDrawing(place);
      return [width / 2 + (x - centre[0]) * scale, height / 2 + (y - centre[1]) * scale];
    },
    fit(places) {
      if (places.length === 0) return;
      reframe = () => engine.fit(places);
      const points = places.map(toDrawing);
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      const [left, right] = [Math.min(...xs), Math.max(...xs)];
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      const freeWidth = width - PIN_PADDING.left - PIN_PADDING.right;
      const freeHeight = height - PIN_PADDING.top - PIN_PADDING.bottom;
      const tight = Math.min(
        freeWidth / Math.max(60, right - left),
        freeHeight / Math.max(60, bottom - top),
      );
      scale = Math.max(0.13, Math.min(1.6, tight));
      centre = [
        (left + right) / 2 + (PIN_PADDING.right - PIN_PADDING.left) / 2 / scale,
        (top + bottom) / 2 + (PIN_PADDING.bottom - PIN_PADDING.top) / 2 / scale,
      ];
      changed();
    },
    focus(place) {
      reframe = () => engine.focus(place);
      centre = toDrawing(place);
      scale = 0.62;
      changed();
    },
    zoomBy(steps) {
      zoomAt(steps > 0 ? 1.5 : 1 / 1.5);
    },
    dispose() {
      listeners.abort();
      observer.disconnect();
      cancelAnimationFrame(request);
      canvas.remove();
    },
  };
  measure();
  return engine;
}
