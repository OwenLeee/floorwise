import { useEffect, useRef } from 'react';
import type { Home } from '../data/types';
import { formatRoomArea } from '../geometry/measure';
import { type StandableRoom, standableRooms } from '../geometry/rooms';

interface RoomListProps {
  home: Home;
  current: StandableRoom | undefined;
  onEnter: (room: StandableRoom) => void;
  /** Rows down the page, or a strip of buttons that slides sideways on a phone. */
  strip?: boolean;
  /** Without 3D there is nowhere to stand, so the list only gives sizes. */
  disabled?: boolean;
}

export function RoomList({
  home,
  current,
  onEnter,
  strip = false,
  disabled = false,
}: RoomListProps) {
  const rooms = standableRooms(home);
  const marked = useRef<HTMLButtonElement>(null);
  // On a phone, the room you stand in may be further along the strip than the screen is wide.
  const inStrip = strip && current?.slug;
  useEffect(() => {
    if (inStrip) marked.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [inStrip]);

  const isTall = home.plan.storeys.length > 1;
  const row = `flex min-h-11 w-full items-center justify-between gap-3 border-t border-line text-left text-[15px] font-semibold ${
    strip
      ? 'max-tablet:w-auto max-tablet:scroll-mx-4 max-tablet:flex-none max-tablet:border-0 max-tablet:px-3.5 max-tablet:whitespace-nowrap max-tablet:ink-frame'
      : ''
  }`;
  return home.plan.storeys.map((storey, index) => (
    <div key={storey.name ?? home.id}>
      {isTall && (
        <h3
          className={`mt-3 mb-1 text-sm font-[650] text-soft ${strip ? 'max-tablet:hidden' : ''}`}
        >
          {storey.name}
        </h3>
      )}
      <ul className={strip ? 'max-tablet:flex max-tablet:gap-2' : ''}>
        {rooms
          .filter((room) => room.storey === index)
          .map((room) => {
            const text = (
              <>
                {room.name}
                <span className="font-[450] tabular-nums">{formatRoomArea(home, room)}</span>
              </>
            );
            return (
              <li key={room.slug}>
                {disabled ? (
                  <span className={row}>{text}</span>
                ) : (
                  <button
                    type="button"
                    ref={current?.slug === room.slug ? marked : undefined}
                    aria-pressed={current?.slug === room.slug}
                    onClick={() => onEnter(room)}
                    className={`${row} not-aria-pressed:hover:bg-wash aria-pressed:bg-ink aria-pressed:px-3 aria-pressed:text-paper`}
                  >
                    {text}
                  </button>
                )}
              </li>
            );
          })}
      </ul>
    </div>
  ));
}
