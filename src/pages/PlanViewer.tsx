import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ghostButton, solidButton } from '../components/buttons';
import { HomeStage, type HomeStageHandle } from '../components/HomeStage';
import { Icon } from '../components/Icon';
import { Lever } from '../components/Lever';
import { Main } from '../components/Main';
import { RoomList } from '../components/RoomList';
import { StoreySwitch, TimeSwitch } from '../components/StageSwitches';
import type { StageStatus } from '../components/stage-context';
import { findHome } from '../data/homes';
import type { Home } from '../data/types';
import { formatBedroomsInline, formatHomeArea } from '../geometry/measure';
import { findRoom, type StandableRoom } from '../geometry/rooms';
import { usePageGround, usePageTitle } from '../hooks/use-page';
import { FROM_HOME, paths } from '../routes';
import type { Insets } from '../three/camera';
import NotFound from './NotFound';

export default function PlanViewer() {
  const { slug } = useParams();
  const home = findHome(slug);
  return home ? <Viewer key={home.id} home={home} /> : <NotFound />;
}

const insets = (width: number): Insets =>
  width < 600
    ? { top: 0.13, right: 0.06, bottom: 0.14, left: 0.06 }
    : { top: 0.12, right: 0.12, bottom: 0.15, left: 0.12 };
const everywhere = () => true;
/** Two switches share one row on a phone. */
const slimSwitch = 'max-tablet:text-sm max-tablet:*:px-1.5';

function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function Viewer({ home }: { home: Home }) {
  usePageGround(home.paint);
  usePageTitle(`Floor plan of ${home.name} | Floorwise`);
  const navigate = useNavigate();
  const { state } = useLocation();
  /** The visitor came from the home's own page, so closing is the same as going back. */
  const cameFromHome = state === FROM_HOME;
  const stage = useRef<HomeStageHandle>(null);

  // The room and the time of day live in the address, so any view can be shared.
  const [query, setQuery] = useSearchParams();
  const room = findRoom(home, query.get('room'));
  const evening = query.get('time') === 'evening';
  const [storey, setStorey] = useState(room?.storey ?? home.plan.storeys.length - 1);
  const [furniture, setFurniture] = useState(true);
  const [measurements, setMeasurements] = useState(false);
  const [status, setStatus] = useState<StageStatus>('loading');
  const has3d = status !== 'unavailable';

  const put = useCallback(
    (name: string, value: string | undefined) =>
      setQuery(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          return next;
        },
        { replace: true, state },
      ),
    [setQuery, state],
  );
  const enter = useCallback(
    (next: StandableRoom) => {
      setStorey(next.storey);
      put('room', next.slug);
    },
    [put],
  );
  const leave = useCallback(() => put('room', undefined), [put]);

  /** The viewer stays on the page for a moment after it closes, and going back twice is too far. */
  const isClosing = useRef(false);
  const close = useCallback(() => {
    if (isClosing.current) return;
    isClosing.current = true;
    if (cameFromHome) navigate(-1);
    else navigate(paths.home(home), { replace: true });
  }, [cameFromHome, navigate, home]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // In full screen the browser uses Escape itself.
      if (event.key !== 'Escape' || document.fullscreenElement) return;
      // The address changes at once, but the page only a moment later.
      if (new URLSearchParams(window.location.search).has('room')) leave();
      else close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [leave, close]);

  return (
    <Main
      className="fixed inset-0 grid grid-rows-[minmax(0,1fr)_auto] tablet:grid-cols-[minmax(0,1fr)_300px] tablet:grid-rows-1"
      style={{ '--paint': home.paint } as CSSProperties}
    >
      <HomeStage
        ref={stage}
        home={home}
        storey={storey}
        evening={evening}
        furniture={furniture}
        measurements={measurements}
        room={room}
        onEnterRoom={enter}
        onLeaveRoom={leave}
        onStatus={setStatus}
        insets={insets}
        landscape={everywhere}
        zoomWithWheel
        pageScrolls={false}
      >
        <div className="absolute top-3 right-3 left-3 z-2 flex justify-between gap-2.5 tablet:top-5 tablet:right-auto tablet:left-6">
          <Link
            to={paths.home(home)}
            className={ghostButton}
            onClick={(event) => {
              // Opening it in a new tab still works as a link does.
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              close();
            }}
          >
            <Icon name="close" /> Close
          </Link>
          {room && has3d && (
            <button type="button" onClick={leave} className={solidButton}>
              <Icon name="left" /> Step back out
            </button>
          )}
        </div>
        <div
          className={`absolute right-4 bottom-2 left-4 flex items-center justify-between gap-4 tablet:right-6 tablet:bottom-[22px] tablet:left-6 ${evening ? 'text-paper' : ''}`}
        >
          <Lever className={`max-tablet:flex-1 ${room ? 'invisible' : ''}`} />
          <div className="ml-auto flex gap-2 max-tablet:hidden">
            {has3d && (
              <button
                type="button"
                className={ghostButton}
                onClick={() => {
                  leave();
                  stage.current?.reset();
                }}
              >
                Reset view
              </button>
            )}
            <button type="button" className={ghostButton} onClick={toggleFullScreen}>
              <Icon name="expand" /> Full screen
            </button>
          </div>
        </div>
      </HomeStage>

      <section
        aria-label="Floor plan controls"
        className="flex min-w-0 flex-col gap-1.5 overflow-auto bg-paper px-4 pt-3 pb-3.5 tablet:gap-[22px] tablet:px-6 tablet:py-5"
      >
        <div className="max-tablet:sr-only">
          <h1 className="wide text-[25px]">{home.name}</h1>
          <p className="mt-1.5 text-[15px] text-soft tabular-nums">
            {formatHomeArea(home)}, {formatBedroomsInline(home.bedrooms)}, {home.district}
          </p>
        </div>
        {has3d ? (
          <div className="grid gap-2 max-tablet:auto-cols-[minmax(min-content,1fr)] max-tablet:grid-flow-col tablet:gap-2.5">
            <TimeSwitch
              evening={evening}
              onChange={(next) => put('time', next ? 'evening' : undefined)}
              className={slimSwitch}
            />
            <StoreySwitch
              home={home}
              value={storey}
              onChange={(next) => {
                leave();
                setStorey(next);
              }}
              className={slimSwitch}
            />
          </div>
        ) : (
          <>
            <p className="text-[15px]">
              This browser cannot show the 3D model, so here is the measured plan.
            </p>
            <StoreySwitch home={home} value={storey} onChange={setStorey} />
          </>
        )}
        <div>
          <h2 className="wide mb-1.5 text-[17px] tracking-[-0.01em] max-tablet:sr-only">
            {has3d ? 'Stand in a room' : 'Rooms'}
          </h2>
          {/* On a phone this slides sideways, and without 3D it has no buttons to bring keys to it. */}
          <div
            {...(!has3d && { tabIndex: 0, role: 'group', 'aria-label': 'Rooms' })}
            className="max-tablet:-mx-4 max-tablet:flex max-tablet:gap-2 max-tablet:overflow-x-auto max-tablet:px-4 max-tablet:py-1"
          >
            <RoomList home={home} current={room} onEnter={enter} strip disabled={!has3d} />
          </div>
        </div>
        {has3d && (
          <>
            <div className="max-tablet:flex max-tablet:gap-[22px]">
              <Check label="Furniture" checked={furniture} onChange={setFurniture} />
              <Check label="Measurements" checked={measurements} onChange={setMeasurements} />
            </div>
            <p className="text-sm text-soft max-tablet:hidden">
              Drag to turn, scroll or pinch to zoom. Arrow keys work too.
            </p>
          </>
        )}
      </section>
    </Main>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-[15px] font-semibold">
      <input
        type="checkbox"
        className="size-5"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
