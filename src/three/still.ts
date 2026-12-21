import { PerspectiveCamera, type WebGLRenderer } from 'three';
import type { Home } from '../data/types';
import type { StandableRoom } from '../geometry/rooms';
import { aimFromAbove, aimFromRoom, START_ORBIT, startGaze } from './camera';
import { HomeModel } from './home-model';
import { createRenderer } from './renderer';

export interface StillRequest {
  home: Home;
  width: number;
  height: number;
  evening?: boolean;
  /** Stand in this room. Without it, the picture shows the whole model. */
  room?: StandableRoom;
  /** Whole models share a scale unless told otherwise, so they can be compared like the plans. */
  pixelsPerMetre?: number;
}

const PIXELS_PER_METRE = 33;
const IDLE = 1500;

/** One spare renderer makes every still picture, then lets its graphics memory go. */
let renderer: WebGLRenderer | undefined;
let release: ReturnType<typeof setTimeout> | undefined;

function borrowRenderer(): WebGLRenderer {
  renderer ??= createSpareRenderer();
  // Not while a picture is being made, which can take seconds on a slow machine.
  clearTimeout(release);
  return renderer;
}

function createSpareRenderer(): WebGLRenderer {
  const canvas = document.createElement('canvas');
  // Before three.js hears of a loss, because it would ask for the memory back. A renderer that has
  // come back looks healthy, but the picture it was making is blank.
  canvas.addEventListener('webglcontextlost', () => {
    if (renderer?.domElement === canvas) letGo();
  });
  return createRenderer(canvas, true);
}

function letGo(): void {
  clearTimeout(release);
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = undefined;
}

const isLost = (target: WebGLRenderer): boolean => target.getContext().isContextLost();

/**
 * Draws a picture and returns it as an image file in memory. A browser can take graphics memory
 * back at any moment, which would leave the picture blank, so a renderer that lost its memory at any
 * point before the picture was ready gets one replacement.
 */
export async function drawStill(request: StillRequest): Promise<Blob> {
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (renderer && isLost(renderer)) letGo();
      const target = borrowRenderer();
      const picture = await drawWith(target, request);
      if (picture && renderer === target && !isLost(target)) return picture;
    }
    throw new Error('No picture was drawn');
  } finally {
    release = setTimeout(letGo, IDLE);
  }
}

function drawWith(
  target: WebGLRenderer,
  { home, width, height, room, evening = false, pixelsPerMetre = PIXELS_PER_METRE }: StillRequest,
): Promise<Blob | null> {
  target.setPixelRatio(1);
  target.setSize(width, height, false);
  const model = new HomeModel(home, { evening });
  const camera = new PerspectiveCamera(20, width / height, 0.05, 300);
  const ground = home.plan.storeys[0];
  if (room) {
    model.poseFromInside(room);
    aimFromRoom(camera, room, startGaze(room, false), false);
  } else if (ground) {
    const top = home.plan.storeys.length - 1;
    model.poseFromAbove(1, top);
    const distance = height / (2 * Math.tan(Math.PI / 18) * pixelsPerMetre);
    aimFromAbove(camera, ground, 1, START_ORBIT, distance, top);
  }
  camera.updateProjectionMatrix();
  target.shadowMap.needsUpdate = true;
  target.render(model.scene, camera);
  model.dispose();
  return new Promise((resolve) => {
    target.domElement.toBlob(resolve, room ? 'image/jpeg' : 'image/png', 0.88);
  });
}
