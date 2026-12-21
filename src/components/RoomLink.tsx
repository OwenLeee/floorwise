import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Home } from '../data/types';
import type { StandableRoom } from '../geometry/rooms';
import { paths } from '../routes';
import { ModelPicture } from './ModelPicture';

interface RoomLinkProps {
  home: Home;
  room: StandableRoom;
  evening: boolean;
  /** The large picture on the left of a group of three. */
  large?: boolean;
  children: ReactNode;
}

/** A picture of a room that opens the viewer in the same place. */
export const RoomLink = ({ home, room, evening, large = false, children }: RoomLinkProps) => (
  <Link
    to={paths.plan(home, { room, evening })}
    className={`group relative block h-[230px] overflow-hidden focus-visible:outline-none tablet:h-auto tablet:min-h-[220px] ${large ? 'tablet:row-span-2 tablet:aspect-[3/2] tablet:h-full tablet:w-full' : ''}`}
    style={{ backgroundColor: home.paint }}
  >
    <ModelPicture
      home={home}
      room={room}
      evening={evening}
      width={large ? 1200 : 760}
      height={large ? 800 : 430}
      className="absolute inset-0"
    />
    <span
      aria-hidden="true"
      className="picture-ring absolute inset-0 z-1 hidden group-focus-visible:block"
    />
    <span className="absolute bottom-0 left-0 bg-ink px-3.5 py-[9px] text-sm text-paper group-hover:bg-paper group-hover:text-ink">
      {children}
    </span>
  </Link>
);
