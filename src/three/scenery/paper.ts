import {
  BufferGeometry,
  type Color,
  DoubleSide,
  Float32BufferAttribute,
  type Material,
  Mesh,
  MeshBasicMaterial,
} from 'three';

export type Vec3 = readonly [x: number, y: number, z: number];
export type Uv = readonly [u: number, v: number];

/** Collects flat coloured triangles, like pieces of cut paper, into one mesh. */
export class Paper {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly uvs: number[] = [];

  /** One colour for the whole triangle, or one for each corner. */
  triangle(
    corners: readonly [Vec3, Vec3, Vec3],
    colour: Color | readonly [Color, Color, Color],
    uvs?: readonly [Uv, Uv, Uv],
  ): void {
    for (let i = 0; i < 3; i++) {
      this.positions.push(...(corners[i] as Vec3));
      const each = Array.isArray(colour) ? (colour[i] as Color) : (colour as Color);
      this.colours.push(each.r, each.g, each.b);
      this.uvs.push(...(uvs?.[i] ?? [0, 0]));
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, colour: Color, uvs?: readonly [Uv, Uv, Uv, Uv]): void {
    this.triangle([a, b, c], colour, uvs && [uvs[0], uvs[1], uvs[2]]);
    this.triangle([a, c, d], colour, uvs && [uvs[0], uvs[2], uvs[3]]);
  }

  /** A box that stands along the axes, for vehicles and boats. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, colour: Color): void {
    const corners = [
      [x, z],
      [x + w, z],
      [x + w, z + d],
      [x, z + d],
    ] as const;
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i] as readonly [number, number];
      const [bx, bz] = corners[(i + 1) % 4] as readonly [number, number];
      const shade = colour.clone().multiplyScalar(i % 2 ? 0.86 : 1);
      this.quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], shade);
    }
    this.quad(
      [x, y + h, z],
      [x + w, y + h, z],
      [x + w, y + h, z + d],
      [x, y + h, z + d],
      colour.clone().multiplyScalar(1.05),
    );
  }

  get isEmpty(): boolean {
    return this.positions.length === 0;
  }

  toMesh(
    material: Material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
  ): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    return new Mesh(geometry, material);
  }
}
