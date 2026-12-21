import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PlaneGeometry,
  PointLight,
  Scene,
  ShadowMaterial,
} from 'three';
import type { Home, Storey } from '../data/types';
import { STOREY_HEIGHT } from '../geometry/furniture';
import type { StandableRoom } from '../geometry/rooms';
import { ease, INK, lerp } from './colour';
import { disposeTree } from './dispose';
import { buildLandscape, type Keep } from './scenery/landscape';
import { buildView, type View } from './scenery/view';
import { FLAT, StoreyModel } from './storey-model';

/** Sky light, sunlight or moonlight, and one lamp in the room you stand in. */
class Lighting {
  private readonly sky = new HemisphereLight('#ffffff', '#e4e4f2', 2.65);
  private readonly sun = new DirectionalLight('#ffffff', 1.35);
  private readonly lamp = new PointLight('#ffc987', 0, 0, 1.1);

  constructor(scene: Scene, { width, depth }: Storey) {
    const reach = Math.max(width, depth) * 0.8 + 2;
    this.sun.position.set(width / 2 - 7, 13, depth / 2 - 3.5);
    this.sun.target.position.set(width / 2, 0, depth / 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 36,
    });
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    scene.add(this.sky, this.sun, this.sun.target, this.lamp);
  }

  set(evening: boolean, room: StandableRoom | undefined): void {
    const { sky, sun, lamp } = this;
    if (evening) {
      sky.color.set(room ? '#a9a4e0' : '#cfcdf2');
      sky.groundColor.set(room ? '#5d5489' : '#5b5a8c');
      sky.intensity = room ? 1.35 : 1.55;
      sun.color.set('#b9c3ff');
      sun.intensity = room ? 0 : 0.7;
    }
    lamp.intensity = evening && room ? 4.6 : 0;
    if (room) lamp.position.set(room.x + room.width / 2, 2.35, room.y + room.depth / 2);
  }

  dispose(): void {
    this.sun.dispose();
  }
}

export interface HomeModelOptions {
  evening: boolean;
  /** Where the small landscape may go. Leave out for no landscape at all. */
  landscape?: Keep;
}

/** All storeys of a home, its lights, the landscape round it and the view from its windows. */
export class HomeModel {
  readonly scene = new Scene();
  private readonly storeys: StoreyModel[];
  private readonly outside = new Group();
  private readonly landscape: Group | undefined;
  private readonly lighting: Lighting;
  private view: { storey: number; scenery: View } | undefined;

  constructor(
    private readonly home: Home,
    private readonly options: HomeModelOptions,
  ) {
    const ground = home.plan.storeys[0];
    if (!ground) throw new Error(`${home.name} has no storeys`);
    this.lighting = new Lighting(this.scene, ground);
    this.storeys = home.plan.storeys.map(
      (storey, i) => new StoreyModel(home, storey, i, options.evening),
    );
    this.scene.add(...this.storeys.map((storey) => storey.root));

    const shadow = new Mesh(
      new PlaneGeometry(60, 60),
      new ShadowMaterial({ color: INK, opacity: 0.26 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(ground.width / 2, 0.02, ground.depth / 2);
    shadow.receiveShadow = true;
    this.outside.add(shadow);
    if (options.landscape) {
      this.landscape = buildLandscape(home, options.evening, options.landscape);
      this.outside.add(this.landscape);
    }
    this.scene.add(this.outside);
  }

  /** The model from above. `raised` runs from 0 (plan) to 1 (model). */
  poseFromAbove(raised: number, storeyOnShow: number): void {
    const height = lerp(FLAT, 1, ease(raised));
    this.storeys.forEach((storey, i) => {
      storey.poseFromAbove(raised, i - storeyOnShow);
    });
    this.outside.visible = true;
    this.outside.position.y = -storeyOnShow * STOREY_HEIGHT * height - 0.16;
    if (this.landscape) this.landscape.scale.y = height;
    if (this.view) this.view.scenery.group.visible = false;
    this.lighting.set(this.options.evening, undefined);
  }

  /** The room at full height, with the view outside its windows. */
  poseFromInside(room: StandableRoom): void {
    this.storeys.forEach((storey, i) => {
      storey.poseFromInside(i - room.storey);
    });
    this.outside.visible = false;
    this.showViewFrom(room.storey);
    this.lighting.set(this.options.evening, room);
  }

  /** The view is large, so it is only built when someone first stands in a room. */
  private showViewFrom(storey: number): void {
    if (this.view?.storey !== storey) {
      if (this.view) {
        this.scene.remove(this.view.scenery.group);
        disposeTree(this.view.scenery.group);
      }
      this.view = { storey, scenery: buildView(this.home, storey, this.options.evening) };
      this.scene.add(this.view.scenery.group);
    }
    this.view.scenery.group.visible = true;
  }

  /** Moves boats, trams and clouds. */
  tick(seconds: number): void {
    this.view?.scenery.tick(seconds);
  }

  showFurniture(visible: boolean): void {
    for (const storey of this.storeys) storey.showFurniture(visible);
  }

  dispose(): void {
    this.lighting.dispose();
    disposeTree(this.scene);
  }
}
