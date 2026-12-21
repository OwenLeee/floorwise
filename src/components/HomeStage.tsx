import {
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Home } from '../data/types';
import type { StandableRoom } from '../geometry/rooms';
import type { Insets } from '../three/camera';
import type { Frame, Stage, StageOptions } from '../three/stage';
import { LeaveRoomContext } from './Lever';
import { PlanDrawing } from './PlanDrawing';
import { type LayOut, RoomLabels } from './RoomLabels';
import { StageContext, type StageStatus, StageStore } from './stage-context';

export interface HomeStageHandle {
  reset(): void;
}

interface HomeStageProps {
  home: Home;
  storey: number;
  evening?: boolean;
  furniture?: boolean;
  measurements?: boolean;
  /** Stand in this room. Without it, look at the model from above. */
  room?: StandableRoom | undefined;
  /** Leave out to hide the room names, which then cannot be clicked either. */
  onEnterRoom?: (room: StandableRoom) => void;
  /** The visitor moved the lever, so they are no longer standing in a room. */
  onLeaveRoom?: () => void;
  onStatus?: (status: StageStatus) => void;
  insets: (width: number, height: number) => Insets;
  landscape?: NonNullable<StageOptions['landscape']>;
  zoomWithWheel?: boolean;
  /** Let the page scroll when a finger moves up or down over the model. */
  pageScrolls?: boolean;
  className?: string;
  children?: ReactNode;
  ref?: React.Ref<HomeStageHandle>;
}

const stillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A live model of a home. The measured drawing is on the page at once. The 3D code loads after
 * that, takes over from the drawing and raises the walls. If this browser has no 3D, the drawing
 * simply stays.
 */
export function HomeStage({
  home,
  storey,
  evening = false,
  furniture = true,
  measurements = false,
  room,
  onEnterRoom,
  onLeaveRoom,
  onStatus,
  insets,
  landscape,
  zoomWithWheel = false,
  pageScrolls = true,
  className = '',
  children,
  ref,
}: HomeStageProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [store] = useState(() => new StageStore());
  const [status, setStatus] = useState<StageStatus>('loading');
  useEffect(() => onStatus?.(status), [onStatus, status]);
  const layOut = useRef<LayOut>(null);
  const lastFrame = useRef<Frame>(null);

  /** The newest props, for code that runs when the 3D module arrives. */
  const latest = useRef({ home, storey, evening, furniture, room, insets });
  latest.current = { home, storey, evening, furniture, room, insets };

  useEffect(() => {
    let cancelled = false;
    let stage: Stage | undefined;
    const start = async () => {
      const { Stage } = await import('../three/stage');
      if (cancelled || !canvas.current) return;
      const now = latest.current;
      stage = new Stage(canvas.current, {
        home: now.home,
        storey: now.storey,
        evening: now.evening,
        raised: stillness() ? 1 : 0,
        insets: (width, height) => latest.current.insets(width, height),
        ...(landscape && { landscape }),
        zoomWithWheel,
        onFrame: (frame) => {
          lastFrame.current = frame;
          store.setRaised(frame.raised);
          layOut.current?.(frame);
        },
        onLost: () => setStatus('unavailable'),
        onRestored: () => setStatus('ready'),
      });
      stage.showFurniture(now.furniture);
      store.stage = stage;
      if (now.room) stage.enter(now.room);
      else stage.raiseTo(1);
      setStatus('ready');
    };
    start().catch((error: unknown) => {
      if (cancelled) return;
      console.warn('The 3D model is not available, so the plan is shown instead.', error);
      setStatus('unavailable');
    });
    return () => {
      cancelled = true;
      store.stage = undefined;
      stage?.dispose();
    };
  }, [landscape, zoomWithWheel, store]);

  const shownHome = useRef(home);
  useEffect(() => {
    if (shownHome.current === home) return;
    shownHome.current = home;
    store.stage?.setHome(home, latest.current.storey);
    if (!stillness()) store.stage?.setRaised(0);
    store.stage?.raiseTo(1);
  }, [home, store]);
  useEffect(() => store.stage?.setEvening(evening), [evening, store]);
  useEffect(() => store.stage?.showFurniture(furniture), [furniture, store]);

  const wasInside = useRef(false);
  useEffect(() => {
    if (room) store.stage?.enter(room);
    else if (wasInside.current) store.stage?.reset();
    if (!room) store.stage?.setStorey(storey);
    wasInside.current = room !== undefined;
  }, [room, storey, store]);

  useImperativeHandle(ref, () => ({
    reset() {
      store.stage?.reset();
      store.stage?.raiseTo(1);
    },
  }));

  const attachLabels = useCallback((next: LayOut | null) => {
    layOut.current = next;
    if (lastFrame.current) next?.(lastFrame.current);
  }, []);

  const label = room
    ? `Inside the ${room.name.toLowerCase()}. Drag or use the arrow keys to look around.`
    : 'Model of the home. Drag or use the arrow keys to turn it. Plus and minus zoom.';

  return (
    <StageContext value={{ store, status }}>
      <div
        ref={box}
        className={`relative overflow-hidden transition-colors duration-500 ease-settle ${className}`}
        data-stage={status}
        data-evening={evening || undefined}
        style={{
          backgroundColor: evening ? `color-mix(in srgb, ${home.paint} 22%, #17193b)` : home.paint,
        }}
      >
        {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: it takes the arrow keys itself, so a screen reader must pass them on */}
        <canvas
          ref={canvas}
          tabIndex={status === 'ready' ? 0 : -1}
          role="application"
          aria-label={label}
          hidden={status === 'unavailable'}
          className={`absolute inset-0 block size-full cursor-grab peer focus-visible:outline-none active:cursor-grabbing ${pageScrolls ? 'touch-pan-y' : 'touch-none'} ${status === 'ready' ? '' : 'invisible'}`}
        />
        <span
          aria-hidden="true"
          className="picture-ring pointer-events-none absolute inset-0 z-1 hidden peer-focus-visible:block"
        />
        {status !== 'ready' && <PlanPoster home={home} storey={storey} insets={insets} />}
        {onEnterRoom && status === 'ready' && (
          <RoomLabels
            home={home}
            storey={storey}
            measurements={measurements}
            onEnterRoom={onEnterRoom}
            ref={attachLabels}
          />
        )}
        <LeaveRoomContext value={onLeaveRoom}>{children}</LeaveRoomContext>
      </div>
    </StageContext>
  );
}

/** The drawing, in the same place and at the same size as the model when its walls are down. */
function PlanPoster({ home, storey, insets }: Pick<HomeStageProps, 'home' | 'storey' | 'insets'>) {
  const poster = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = poster.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    const place = () => {
      const space = insets(parent.clientWidth, parent.clientHeight);
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        element.style[side] = `${space[side] * 100}%`;
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [insets]);
  return (
    <div ref={poster} className="absolute">
      <PlanDrawing plan={home.plan} storey={storey} fit />
    </div>
  );
}
