import { type PerspectiveCamera, Vector3 } from 'three';
import type { Storey } from '../data/types';
import { STOREY_HEIGHT } from '../geometry/furniture';
import { roomArea } from '../geometry/measure';
import type { StandableRoom } from '../geometry/rooms';
import { ease, lerp } from './colour';
import { CUT_HEIGHT, FLAT } from './storey-model';

export interface Orbit {
  /** Turn round the model, in radians. */
  yaw: number;
  /** Tilt away from looking straight down, in radians. */
  tilt: number;
  zoom: number;
}
export const START_ORBIT: Readonly<Orbit> = { yaw: -0.62, tilt: 0.86, zoom: 1 };

/** Direction you look in from inside a room, in radians. */
export interface Gaze {
  yaw: number;
  pitch: number;
}

/** Share of the canvas to keep clear on each side. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const EYE_HEIGHT = 1.5;
const ORBIT_FOV = 20;

/** Tall screens and small rooms need a wider view. */
const fieldOfView = (room: StandableRoom, portrait: boolean): number =>
  portrait ? 82 : roomArea(room) < 7 ? 72 : 60;

export function startGaze(room: StandableRoom, portrait: boolean): Gaze {
  const { stand, lookAt, window } = room.viewpoint;
  const target = portrait && window ? window : lookAt;
  return { yaw: Math.atan2(target[0] - stand[0], target[1] - stand[1]), pitch: -0.1 };
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** A drag in pixels turns your head. The room follows the finger, so a drag to the left looks right. */
export const turnHead = ({ yaw, pitch }: Gaze, dx: number, dy: number): Gaze => ({
  yaw: yaw + dx * 0.005,
  pitch: clamp(pitch + dy * 0.004, -1, 0.6),
});

/** A drag in pixels turns the model with the finger. */
export const turnModel = (orbit: Orbit, dx: number, dy: number): Orbit => ({
  ...orbit,
  yaw: orbit.yaw - dx * 0.008,
  tilt: clamp(orbit.tilt - dy * 0.006, 0.15, 1.35),
});

const arrows: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-24, 0],
  ArrowRight: [24, 0],
  ArrowUp: [0, -18],
  ArrowDown: [0, 18],
};
/**
 * The drag that an arrow key stands for. From above, the key pushes the model its way. In a room
 * you look the way the key points, which is the opposite drag.
 */
export function arrowDrag(key: string, inRoom: boolean): readonly [number, number] | undefined {
  const drag = arrows[key];
  return drag && inRoom ? [-drag[0], -drag[1]] : drag;
}

export function aimFromRoom(
  camera: PerspectiveCamera,
  room: StandableRoom,
  { yaw, pitch }: Gaze,
  portrait: boolean,
): void {
  const [x, z] = room.viewpoint.stand;
  camera.clearViewOffset();
  camera.fov = fieldOfView(room, portrait);
  camera.near = 0.08;
  camera.far = 3200;
  camera.position.set(x, EYE_HEIGHT, z);
  camera.up.set(0, 1, 0);
  camera.lookAt(
    x + Math.sin(yaw) * Math.cos(pitch),
    EYE_HEIGHT + Math.sin(pitch),
    z + Math.cos(yaw) * Math.cos(pitch),
  );
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Swings from straight above (plan) to the orbit position (model) as the walls rise. */
export function aimFromAbove(
  camera: PerspectiveCamera,
  { width, depth }: Storey,
  raised: number,
  { yaw, tilt }: Pick<Orbit, 'yaw' | 'tilt'>,
  distance: number,
  storeyOnShow: number,
): void {
  const amount = ease(raised);
  const turn = yaw * amount;
  const lean = Math.max(0.0008, tilt * amount);
  // Two-storey homes are looked at a little lower, so that both storeys stay in the picture.
  const centre = new Vector3(width / 2, (0.7 - storeyOnShow * 1.3) * amount, depth / 2);
  camera.fov = ORBIT_FOV;
  camera.near = 1;
  camera.far = 400;
  camera.position.set(
    centre.x + Math.sin(turn) * Math.sin(lean) * distance,
    centre.y + Math.cos(lean) * distance,
    centre.z + Math.cos(turn) * Math.sin(lean) * distance,
  );
  if (lean > 0.02) camera.up.set(0, 1, 0);
  else camera.up.set(-Math.sin(turn), 0, -Math.cos(turn)).normalize();
  camera.lookAt(centre);
  camera.updateMatrixWorld();
}

/**
 * Frames the model inside the free part of the canvas. The distance is worked out from the start
 * angle, so turning the model does not make it grow and shrink.
 */
export function frameModel(
  camera: PerspectiveCamera,
  storey: Storey,
  storeyOnShow: number,
  raised: number,
  orbit: Orbit,
  insets: Insets,
  size: { width: number; height: number },
): void {
  camera.clearViewOffset();
  camera.fov = ORBIT_FOV;
  camera.updateProjectionMatrix();
  const amount = ease(raised);
  const drop = storeyOnShow * STOREY_HEIGHT * lerp(FLAT, 1, amount);
  const corners: Vector3[] = [];
  for (const x of [-0.1, storey.width + 0.1]) {
    for (const z of [-0.1, storey.depth + 0.1]) {
      for (const y of [-0.16 - drop, CUT_HEIGHT * amount]) corners.push(new Vector3(x, y, z));
    }
  }
  const freeWidth = 1 - insets.left - insets.right;
  const freeHeight = 1 - insets.top - insets.bottom;

  let distance = 30;
  let middle = { x: 0, y: 0 };
  for (let pass = 0; pass < 7; pass++) {
    aimFromAbove(camera, storey, raised, START_ORBIT, distance, storeyOnShow);
    const onScreen = corners.map((corner) => corner.clone().project(camera));
    const xs = onScreen.map((point) => point.x);
    const ys = onScreen.map((point) => point.y);
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [bottom, top] = [Math.min(...ys), Math.max(...ys)];
    distance *= Math.max((right - left) / 2 / freeWidth, (top - bottom) / 2 / freeHeight);
    middle = { x: (left + right) / 2, y: (bottom + top) / 2 };
  }

  aimFromAbove(camera, storey, raised, orbit, distance / orbit.zoom, storeyOnShow);
  const { width, height } = size;
  camera.setViewOffset(
    width,
    height,
    (middle.x / 2 - (insets.left - insets.right) / 2) * width,
    (-middle.y / 2 - (insets.top - insets.bottom) / 2) * height,
    width,
    height,
  );
  camera.updateProjectionMatrix();
}
