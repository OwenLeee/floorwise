import type { Material, Object3D } from 'three';

interface Drawable {
  geometry?: { dispose(): void };
  material?: Material | Material[];
}

export function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    const { geometry, material } = node as Object3D & Drawable;
    geometry?.dispose();
    for (const each of material ? [material].flat() : []) each.dispose();
  });
}
