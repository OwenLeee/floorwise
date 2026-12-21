import { PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import type { Home, Storey } from '../data/types';
import type { StandableRoom } from '../geometry/rooms';
import {
  aimFromRoom,
  arrowDrag,
  frameModel,
  type Gaze,
  type Insets,
  type Orbit,
  START_ORBIT,
  startGaze,
  turnHead,
  turnModel,
} from './camera';
import { HomeModel } from './home-model';
import { createRenderer } from './renderer';
import type { Keep } from './scenery/landscape';

const PHONE = 720;
/** Scenery that moves on its own runs at about 30 frames a second. A drag gets every frame. */
const IDLE_FRAME = 30;

export const prefersStillness = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the page needs to place labels over the model after each frame. */
export interface Frame {
  width: number;
  height: number;
  /** 0 is plan, 1 is model. */
  raised: number;
  room: StandableRoom | undefined;
  storey: number;
  /** Turns a point in the model into pixels on the canvas. */
  toScreen: (x: number, y: number, z: number) => readonly [left: number, top: number];
}

export interface StageOptions {
  home: Home;
  storey: number;
  evening: boolean;
  raised: number;
  insets: (width: number, height: number) => Insets;
  /** Where the landscape may stand on the canvas, in units of half the home's size. */
  landscape?: (across: number, down: number, canvasWidth: number) => boolean;
  zoomWithWheel?: boolean;
  onFrame?: (frame: Frame) => void;
  /** The browser took the graphics memory back. The page should show the drawing. */
  onLost?: () => void;
  /** The browser gave it back, and the model is on its way again. */
  onRestored?: () => void;
}

/** One live 3D view on a canvas. It draws only when something changes. */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(20, 1, 0.05, 300);
  private readonly listeners = new AbortController();
  private readonly resize: ResizeObserver;
  private readonly watcher: IntersectionObserver;

  private home: Home;
  private storey: number;
  private evening: boolean;
  private model!: HomeModel;
  private room: StandableRoom | undefined;
  private raised: number;
  private raiseGoal: number;
  private orbit: Orbit = { ...START_ORBIT };
  private gaze: Gaze = { yaw: 0, pitch: 0 };
  private furniture = true;

  private width = 0;
  private height = 0;
  private onScreen = true;
  private shadowsStale = true;
  private shadowsAt = -1;
  private request = 0;
  private lastFrame = 0;
  private lastDrawn = 0;
  private asked = false;
  private disposed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: StageOptions,
  ) {
    this.renderer = createRenderer(canvas);
    this.home = options.home;
    this.storey = options.storey;
    this.evening = options.evening;
    this.raised = this.raiseGoal = options.raised;
    this.measure();
    this.buildModel();

    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(this.container);
    this.watcher = new IntersectionObserver((entries) => {
      this.onScreen = entries.at(-1)?.isIntersecting ?? true;
      if (this.onScreen) this.redraw();
    });
    this.watcher.observe(canvas);
    this.listen();
  }

  private get container(): HTMLElement {
    return this.canvas.parentElement ?? this.canvas;
  }
  private get storeyPlan(): Storey {
    const storey = this.home.plan.storeys[this.storey];
    if (!storey) throw new Error(`${this.home.name} has no storey ${this.storey}`);
    return storey;
  }

  // --------------------------------------------------------- what the page asks

  setHome(home: Home, storey: number): void {
    this.home = home;
    this.storey = storey;
    this.room = undefined;
    this.orbit.zoom = 1;
    this.buildModel();
    this.redraw();
  }

  setStorey(storey: number): void {
    if (storey === this.storey && !this.room) return;
    this.storey = storey;
    this.room = undefined;
    this.shadowsStale = true;
    this.redraw();
  }

  setEvening(evening: boolean): void {
    if (evening === this.evening) return;
    this.evening = evening;
    this.buildModel();
    this.redraw();
  }

  showFurniture(visible: boolean): void {
    if (visible === this.furniture) return;
    this.furniture = visible;
    this.model.showFurniture(visible);
    this.shadowsStale = true;
    this.redraw();
  }

  /** Moves the walls at once, as the lever is dragged. */
  setRaised(raised: number): void {
    this.room = undefined;
    this.raised = this.raiseGoal = raised;
    this.redraw();
  }

  /** Lets the walls rise or sink on their own. */
  raiseTo(goal: number): void {
    this.room = undefined;
    this.raiseGoal = goal;
    if (prefersStillness()) this.raised = goal;
    this.redraw();
  }

  enter(room: StandableRoom): void {
    this.storey = room.storey;
    this.room = room;
    this.raised = this.raiseGoal = 1;
    this.gaze = startGaze(room, this.width < this.height);
    this.shadowsStale = true;
    this.redraw();
  }

  /** Back to the start position above the model. */
  reset(): void {
    this.room = undefined;
    this.orbit = { ...START_ORBIT };
    this.shadowsStale = true;
    this.redraw();
  }

  /** Turns the model, or your head when you stand in a room. Takes a drag in pixels. */
  turn(dx: number, dy: number): void {
    if (this.room) this.gaze = turnHead(this.gaze, dx, dy);
    else this.orbit = turnModel(this.orbit, dx, dy);
    this.asked = true;
    this.redraw();
  }

  zoomBy(factor: number): void {
    if (this.room) return;
    this.orbit.zoom = Math.max(0.6, Math.min(4, this.orbit.zoom * factor));
    this.redraw();
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.abort();
    this.resize.disconnect();
    this.watcher.disconnect();
    cancelAnimationFrame(this.request);
    this.model.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // ------------------------------------------------------------------- set-up

  private buildModel(): void {
    this.model?.dispose();
    const { landscape } = this.options;
    this.model = new HomeModel(this.home, {
      evening: this.evening,
      ...(landscape && { landscape: this.keepClearOf(landscape) }),
    });
    this.model.showFurniture(this.furniture);
    this.shadowsStale = true;
  }

  /** Turns a rule about the canvas into one about the ground the model stands on. */
  private keepClearOf(rule: NonNullable<StageOptions['landscape']>): Keep {
    const cos = Math.cos(START_ORBIT.yaw);
    const sin = Math.sin(START_ORBIT.yaw);
    return (dx, dz, halfWidth, halfDepth) => {
      const size = Math.hypot(halfWidth, halfDepth);
      return rule((dx * cos - dz * sin) / size, (-dx * sin - dz * cos) / size, this.width);
    };
  }

  private measure(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    const crossedPhoneSize = this.width > 0 && width <= PHONE !== this.width <= PHONE;
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width <= PHONE ? 1.75 : 2));
    this.renderer.setSize(width, height, false);
    if (crossedPhoneSize && this.options.landscape) this.buildModel();
    this.redraw();
  }

  // ------------------------------------------------------------------ drawing

  private redraw(): void {
    if (this.request || this.disposed) return;
    this.request = requestAnimationFrame((now) => this.onAnimationFrame(now));
  }

  private onAnimationFrame(now: number): void {
    this.request = 0;
    if (this.disposed || !this.width) return;

    const rising = Math.abs(this.raiseGoal - this.raised) > 0.002;
    if (rising) {
      const frames = Math.min(4, (now - (this.lastFrame || now - 16)) / 16.7);
      this.raised += (this.raiseGoal - this.raised) * (1 - 0.925 ** frames);
    } else {
      this.raised = this.raiseGoal;
    }
    this.lastFrame = now;

    const alive =
      this.room !== undefined && this.onScreen && !document.hidden && !prefersStillness();
    if (alive && !this.asked && now - this.lastDrawn < IDLE_FRAME) {
      this.redraw();
      return;
    }
    this.lastDrawn = now;
    this.asked = false;
    if (alive) this.model.tick(now / 1000);
    this.draw();
    if (rising || alive) this.redraw();
  }

  private draw(): void {
    const { camera, width, height, room, storey } = this;
    camera.aspect = width / height;
    if (room) {
      this.model.poseFromInside(room);
      aimFromRoom(camera, room, this.gaze, width < height);
    } else {
      this.model.poseFromAbove(this.raised, storey);
      const insets = this.options.insets(width, height);
      const size = { width, height };
      frameModel(camera, this.storeyPlan, storey, this.raised, this.orbit, insets, size);
    }
    if (this.shadowsStale || this.shadowsAt !== this.raised) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowsStale = false;
      this.shadowsAt = this.raised;
    }
    this.renderer.render(this.model.scene, camera);

    const point = new Vector3();
    this.options.onFrame?.({
      width,
      height,
      raised: this.raised,
      room,
      storey,
      toScreen: (x, y, z) => {
        point.set(x, y, z).project(camera);
        return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
      },
    });
  }

  // -------------------------------------------------------------------- input

  private listen(): void {
    const { canvas } = this;
    const { signal } = this.listeners;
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
          if (pinch) this.zoomBy(spread / pinch);
          pinch = spread;
        } else {
          this.turn(event.clientX - last[0], event.clientY - last[1]);
        }
      },
      { signal },
    );
    if (this.options.zoomWithWheel) {
      canvas.addEventListener(
        'wheel',
        (event) => {
          event.preventDefault();
          this.zoomBy(Math.exp(-event.deltaY * 0.0015));
        },
        { signal, passive: false },
      );
    }
    canvas.addEventListener(
      'keydown',
      (event) => {
        const step = arrowDrag(event.key, this.room !== undefined);
        if (step) {
          event.preventDefault();
          this.turn(...step);
        } else if (event.key === '+' || event.key === '=') this.zoomBy(1.15);
        else if (event.key === '-') this.zoomBy(1 / 1.15);
      },
      { signal },
    );
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        // three.js tells the browser that it wants the memory back, and then sets itself up again.
        if (!this.disposed) this.options.onLost?.();
      },
      { signal },
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        if (this.disposed) return;
        this.shadowsStale = true;
        this.redraw();
        this.options.onRestored?.();
      },
      { signal },
    );
  }

  /** For the frame-rate check in `scripts/measure-frames.mjs`. */
  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }
}
