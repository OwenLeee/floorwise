import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  type Object3D,
} from 'three';

type Vec3 = readonly [number, number, number];
type Quad = readonly [Vec3, Vec3, Vec3, Vec3];

/**
 * Collects boxes and turns them into one mesh. Everything that shares a material goes into one
 * Solid, so a whole home is about twenty draw calls however much furniture it has.
 */
export class Solid {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];

  face(corners: Quad, normal: Vec3): void {
    const start = this.positions.length / 3;
    for (const corner of corners) {
      this.positions.push(...corner);
      this.normals.push(...normal);
    }
    this.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  /** `top` lets the upper face go to another Solid, which is how walls get their ink cut line. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, top: Solid = this): void {
    const X = x + w;
    const Y = y + h;
    const Z = z + d;
    top.face(
      [
        [x, Y, z],
        [x, Y, Z],
        [X, Y, Z],
        [X, Y, z],
      ],
      [0, 1, 0],
    );
    this.face(
      [
        [x, y, z],
        [X, y, z],
        [X, y, Z],
        [x, y, Z],
      ],
      [0, -1, 0],
    );
    this.face(
      [
        [x, y, Z],
        [X, y, Z],
        [X, Y, Z],
        [x, Y, Z],
      ],
      [0, 0, 1],
    );
    this.face(
      [
        [X, y, z],
        [x, y, z],
        [x, Y, z],
        [X, Y, z],
      ],
      [0, 0, -1],
    );
    this.face(
      [
        [X, y, Z],
        [X, y, z],
        [X, Y, z],
        [X, Y, Z],
      ],
      [1, 0, 0],
    );
    this.face(
      [
        [x, y, z],
        [x, y, Z],
        [x, Y, Z],
        [x, Y, z],
      ],
      [-1, 0, 0],
    );
  }

  toMesh(material: Material, { cast = true, receive = true } = {}): Object3D {
    if (this.indices.length === 0) return new Group();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setIndex(this.indices);
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}
