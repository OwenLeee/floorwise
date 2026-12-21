import { PCFShadowMap, WebGLRenderer } from 'three';

/** Throws when the browser cannot draw in 3D. */
export function createRenderer(canvas: HTMLCanvasElement, keepPicture = false): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: keepPicture,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Shadows only change when the walls or the furniture do.
  renderer.shadowMap.autoUpdate = false;
  return renderer;
}
