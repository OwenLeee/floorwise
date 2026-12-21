import {
  Color,
  type LineSegments,
  type Mesh,
  MeshBasicMaterial,
  type Object3D,
  Raycaster,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { homes } from '../../src/data/homes';
import { wallParts } from '../../src/geometry/walls';
import { INK } from '../../src/three/colour';
import { CUT_HEIGHT, StoreyModel } from '../../src/three/storey-model';

const DOWN = new Vector3(0, -1, 0);

/** Everything that shows, with hidden groups left out. */
function shown(object: Object3D, found: Object3D[] = []): Object3D[] {
  if (!object.visible) return found;
  found.push(object);
  for (const child of object.children) shown(child, found);
  return found;
}

describe.each(homes)('the flat plan of $name', (home) => {
  it('shows the swing of every door above the floor and the door', () => {
    home.plan.storeys.forEach((storey, index) => {
      const model = new StoreyModel(home, storey, index, false);
      model.poseFromAbove(0, 0);
      model.root.updateMatrixWorld(true);
      const parts = shown(model.root);
      const solid = parts.filter((part) => (part as Mesh).isMesh);
      const corners = parts
        .filter((part) => (part as LineSegments).isLineSegments)
        .flatMap((part) => {
          const { position } = (part as LineSegments).geometry.attributes;
          if (!position) return [];
          return Array.from({ length: position.count }, (_, i) =>
            part.localToWorld(new Vector3().fromBufferAttribute(position, i)),
          );
        });
      const doors = storey.walls.flatMap((wall) =>
        wallParts(wall).openings.filter(({ kind }) => kind === 'door'),
      );
      for (const { hinge, ajar, shut } of doors) {
        // Where the door is when it is half open, and at its open end.
        const half = [0, 1].map((axis) => {
          const [h = 0, a = 0, s = 0] = [hinge[axis], ajar[axis], shut[axis]];
          return h + (a + s - 2 * h) * Math.SQRT1_2;
        });
        for (const [x = 0, z = 0] of [half, ajar]) {
          const line = Math.max(
            ...corners.filter((c) => Math.hypot(c.x - x, c.z - z) < 0.01).map((c) => c.y),
          );
          const ray = new Raycaster(new Vector3(x, 5, z), DOWN);
          const top = ray.intersectObjects(solid, false)[0]?.point.y ?? Number.NEGATIVE_INFINITY;
          expect(line - top, `door at ${hinge}`).toBeGreaterThan(0.005);
        }
      }
    });
  });

  it('has no ink inside walls that carry on to the ceiling', () => {
    home.plan.storeys.forEach((storey, index) => {
      const model = new StoreyModel(home, storey, index, false);
      const inkAtCut = () => {
        model.root.updateMatrixWorld(true);
        return shown(model.root).filter((part) => {
          const { isMesh, material, geometry } = part as Mesh;
          if (!isMesh || !(material instanceof MeshBasicMaterial)) return false;
          geometry.computeBoundingBox();
          return (
            material.color.equals(new Color(INK)) &&
            Math.abs((geometry.boundingBox?.max.y ?? 0) - CUT_HEIGHT) < 0.001
          );
        }).length;
      };
      model.poseFromAbove(1, 0);
      expect(inkAtCut(), 'on show').toBe(1);
      model.poseFromAbove(1, -1);
      expect(inkAtCut(), 'under another storey').toBe(0);
      model.poseFromInside(0);
      expect(inkAtCut(), 'from inside').toBe(0);
    });
  });

  it('keeps the doors of a lower storey under the floor above', () => {
    home.plan.storeys.slice(1).forEach((storey, i) => {
      const upper = new StoreyModel(home, storey, i + 1, false);
      const lowerStorey = home.plan.storeys[i];
      if (!lowerStorey) return;
      const lower = new StoreyModel(home, lowerStorey, i, false);
      upper.poseFromAbove(0, 0);
      lower.poseFromAbove(0, -1);
      upper.root.updateMatrixWorld(true);
      lower.root.updateMatrixWorld(true);
      const floor = shown(upper.root).filter((part) => (part as Mesh).isMesh);
      const doors = lowerStorey.walls.flatMap((wall) =>
        wallParts(wall).openings.filter(({ kind }) => kind === 'door'),
      );
      expect(doors.length).toBeGreaterThan(0);
      for (const { ajar } of doors) {
        const [x, z] = ajar;
        const line = Math.max(
          ...shown(lower.root)
            .filter((part) => (part as LineSegments).isLineSegments)
            .flatMap((part) => {
              const { position } = (part as LineSegments).geometry.attributes;
              if (!position) return [];
              return Array.from({ length: position.count }, (_, n) =>
                part.localToWorld(new Vector3().fromBufferAttribute(position, n)),
              );
            })
            .filter((point) => Math.hypot(point.x - x, point.z - z) < 0.01)
            .map((point) => point.y),
        );
        const hits = new Raycaster(new Vector3(x, 5, z), DOWN).intersectObjects(floor, false);
        expect((hits[0]?.point.y ?? line) - line, `door at ${ajar}`).toBeGreaterThan(0.005);
      }
    });
  });
});
