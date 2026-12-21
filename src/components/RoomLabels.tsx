import { type Ref, useImperativeHandle, useMemo, useRef } from 'react';
import type { Home } from '../data/types';
import { formatLength, formatRoomArea, roomArea, WALL_ALLOWANCE } from '../geometry/measure';
import { type PlacedRoom, roomsOf, type StandableRoom } from '../geometry/rooms';
import type { Frame } from '../three/stage';

/** Puts the labels over the model. Runs after every frame, so it stays out of React. */
export type LayOut = (frame: Frame) => void;

interface RoomLabelsProps {
  home: Home;
  storey: number;
  measurements: boolean;
  onEnterRoom: (room: StandableRoom) => void;
  ref: Ref<LayOut>;
}

const labelStyle =
  'absolute top-0 left-0 bg-paper px-2 py-[5px] text-center text-[13px] leading-tight whitespace-nowrap max-tablet:px-1.5 max-tablet:py-[3px] max-tablet:text-xs';

function place(element: HTMLElement, at: readonly [number, number] | undefined): void {
  if (at) {
    const [left, top] = at;
    element.style.transform = `translate(-50%, -50%) translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  }
  element.style.visibility = at ? 'visible' : 'hidden';
}

export function RoomLabels({ home, storey, measurements, onEnterRoom, ref }: RoomLabelsProps) {
  const layer = useRef<HTMLDivElement>(null);
  const plan = home.plan.storeys[storey];
  /** Largest first, so that a small room gives way when two labels would overlap. */
  const rooms = useMemo(
    () =>
      roomsOf(home)
        .filter((room) => room.storey === storey && room.use !== 'hall' && room.use !== 'stairwell')
        .sort((a, b) => roomArea(b) - roomArea(a)),
    [home, storey],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: new text means new label sizes
  useImperativeHandle(ref, () => {
    // Reading sizes on every frame would force the browser to lay the page out again.
    const sizes = new Map<HTMLElement, { w: number; h: number }>();
    const sizeOfLabel = (element: HTMLElement) => {
      let size = sizes.get(element);
      if (!size) {
        size = { w: element.offsetWidth / 2 + 3, h: element.offsetHeight / 2 + 3 };
        sizes.set(element, size);
      }
      return size;
    };
    return (frame: Frame) => {
      const elements = [...(layer.current?.children ?? [])] as HTMLElement[];
      const taken: { left: number; top: number; w: number; h: number }[] = [];
      const show = !frame.room && frame.storey === storey;
      rooms.forEach((room, i) => {
        const element = elements[i];
        if (!element) return;
        const [left, top] = frame.toScreen(
          room.x + room.width / 2,
          0.5 * frame.raised,
          room.y + room.depth / 2,
        );
        const { w, h } = sizeOfLabel(element);
        const free =
          show &&
          !taken.some((t) => Math.abs(t.left - left) < t.w + w && Math.abs(t.top - top) < t.h + h);
        if (free) taken.push({ left, top, w, h });
        place(element, free ? [left, top] : undefined);
      });
      const [across, down] = elements.slice(rooms.length);
      if (across && down && plan) {
        place(across, show ? frame.toScreen(plan.width / 2, 0, plan.depth + 0.55) : undefined);
        place(down, show ? frame.toScreen(plan.width + 0.65, 0, plan.depth / 2) : undefined);
      }
    };
  }, [rooms, storey, plan, measurements]);

  const sizeOf = (room: PlacedRoom) => {
    if (room.use === 'void') return '';
    if (!measurements) return formatRoomArea(home, room);
    const side = (metres: number) => formatLength(home, metres - WALL_ALLOWANCE);
    return `${side(room.width)} × ${side(room.depth)}`;
  };

  return (
    <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden">
      {rooms.map((room) => {
        const text = (
          <>
            <b className="block font-[650]">{room.name}</b>
            <span className="tabular-nums">{sizeOf(room)}</span>
          </>
        );
        const standable = room.viewpoint ? (room as StandableRoom) : undefined;
        return standable ? (
          <button
            key={room.slug}
            type="button"
            onClick={() => onEnterRoom(standable)}
            className={`${labelStyle} pointer-events-auto hover:bg-ink hover:text-paper`}
          >
            {text}
          </button>
        ) : (
          <span key={room.slug} className={labelStyle}>
            {text}
          </span>
        );
      })}
      {measurements &&
        plan &&
        [plan.width, plan.depth].map((metres, i) => (
          <span
            key={i === 0 ? 'across' : 'down'}
            className="absolute top-0 left-0 bg-ink px-2 py-[5px] text-[13px] leading-tight whitespace-nowrap text-paper tabular-nums"
          >
            {formatLength(home, metres)}
          </span>
        ))}
    </div>
  );
}
