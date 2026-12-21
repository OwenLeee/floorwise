import { type CSSProperties, useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ghostButton, solidButton } from '../components/buttons';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { HomeStage } from '../components/HomeStage';
import { Icon } from '../components/Icon';
import { Lever } from '../components/Lever';
import { Main } from '../components/Main';
import { PlanDrawing } from '../components/PlanDrawing';
import { RoomLink } from '../components/RoomLink';
import { RoomList } from '../components/RoomList';
import { StoreySwitch, TimeSwitch } from '../components/StageSwitches';
import type { StageStatus } from '../components/stage-context';
import { cities } from '../data/cities';
import { homesIn } from '../data/homes';
import type { City, Home } from '../data/types';
import { formatHomeArea, formatRent, formatRoomArea, homeArea } from '../geometry/measure';
import { roomsToPicture, type StandableRoom } from '../geometry/rooms';
import { homeFaces } from '../geometry/windows';
import { usePageGround, usePageTitle } from '../hooks/use-page';
import { CityMap } from '../map/CityMap';
import { FROM_HOME, paths } from '../routes';
import type { Insets } from '../three/camera';

const insets = (width: number): Insets =>
  width < 600
    ? { top: 0.2, right: 0.06, bottom: 0.2, left: 0.06 }
    : { top: 0.15, right: 0.1, bottom: 0.17, left: 0.1 };
const smallSwitch = 'max-tablet:text-[15px] max-tablet:*:px-3';
const everywhere = () => true;

export default function HomeDetail({ home }: { home: Home }) {
  const city = cities[home.city];
  usePageGround(home.paint);
  usePageTitle(`${home.name}, ${home.district} | Floorwise`);

  const [room, setRoom] = useState<StandableRoom>();
  const [evening, setEvening] = useState(false);
  const [storey, setStorey] = useState(home.plan.storeys.length - 1);
  const [status, setStatus] = useState<StageStatus>('loading');
  const has3d = status !== 'unavailable';
  const stage = useRef<HTMLDivElement>(null);

  const enter = useCallback((next: StandableRoom) => {
    setRoom(next);
    setStorey(next.storey);
    // The list is below the model on small screens, so bring the model back into view.
    if (window.matchMedia('(width < 1001px)').matches) {
      stage.current?.scrollIntoView({ block: 'center' });
    }
  }, []);
  const leave = useCallback(() => setRoom(undefined), []);

  return (
    <>
      <Header city={home.city} />
      <Main style={{ '--paint': home.paint } as CSSProperties}>
        <div className="grid laptop:h-[max(660px,min(calc(100vh-78px),860px))] laptop:grid-cols-[minmax(0,1.75fr)_minmax(340px,1fr)]">
          <div
            ref={stage}
            className="h-[min(62svh,520px)] tablet:h-[min(66vh,560px)] laptop:h-full"
          >
            <HomeStage
              home={home}
              storey={storey}
              evening={evening}
              room={room}
              onEnterRoom={enter}
              onLeaveRoom={leave}
              onStatus={setStatus}
              insets={insets}
              landscape={everywhere}
              className="h-full"
            >
              <div className="absolute top-3 left-3 z-2 flex gap-2.5 tablet:top-5 tablet:left-6">
                {room ? (
                  <button
                    type="button"
                    onClick={leave}
                    className={`${solidButton} max-tablet:px-3.5`}
                  >
                    <Icon name="left" /> Step back out
                  </button>
                ) : (
                  <Link
                    to={paths.city(home.city)}
                    aria-label={`Back to ${city.name} homes`}
                    className={`${ghostButton} max-tablet:px-3.5`}
                  >
                    <Icon name="left" /> <span className="max-tablet:hidden">{city.name}</span>
                  </Link>
                )}
              </div>
              <div className="absolute top-3 right-3 z-2 flex flex-col items-end gap-2 tablet:top-5 tablet:right-6 tablet:flex-row tablet:gap-2.5">
                <StoreySwitch
                  home={home}
                  value={storey}
                  onChange={(next) => {
                    setRoom(undefined);
                    setStorey(next);
                  }}
                  className={smallSwitch}
                />
                {has3d && (
                  <TimeSwitch evening={evening} onChange={setEvening} className={smallSwitch} />
                )}
              </div>
              <div
                className={`absolute right-3 bottom-2.5 left-4 flex items-center justify-between gap-4 tablet:right-6 tablet:bottom-5 tablet:left-6 ${evening ? 'text-paper' : ''}`}
              >
                <Lever
                  className={`max-tablet:flex-1 max-tablet:gap-2.5 ${room ? 'invisible' : ''}`}
                />
                <Link
                  to={paths.plan(home, { room, evening })}
                  state={FROM_HOME}
                  aria-label="Open full screen"
                  className={`${ghostButton} ml-auto max-tablet:px-[13px]`}
                >
                  <Icon name="expand" /> <span className="max-tablet:hidden">Full screen</span>
                </Link>
              </div>
            </HomeStage>
          </div>
          <Facts home={home} city={city} room={room} onEnter={enter} has3d={has3d} />
        </div>
        <Pictures home={home} />
        <Layout home={home} />
        <Neighbours home={home} />
      </Main>
      <Footer />
    </>
  );
}

function Facts({
  home,
  city,
  room,
  onEnter,
  has3d,
}: {
  home: Home;
  city: City;
  room: StandableRoom | undefined;
  onEnter: (room: StandableRoom) => void;
  has3d: boolean;
}) {
  const facts = [
    [city.areaLabel, `${formatHomeArea(home)} (${homeArea(home).toFixed(1)} m²)`],
    ['Bedrooms', home.bedrooms === 0 ? 'Studio' : String(home.bedrooms)],
    ['Floor', home.floorLabel],
    ['View', `${home.view.label}, facing ${homeFaces(home)}`],
    ['Details', home.details.join(', ')],
  ] as const;
  return (
    <section
      aria-label="Facts and rooms"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a panel that scrolls must be reachable by keyboard
      tabIndex={0}
      className="flex flex-col overflow-auto px-page pt-6 pb-8 laptop:pt-[26px] laptop:pr-page laptop:pb-5 laptop:pl-8"
    >
      <h1 className="wide text-[clamp(30px,2.9vw,42px)]">{home.name}</h1>
      <p className="mt-2 text-soft">
        {home.district}, {city.name}
      </p>
      <p className="mt-5 mb-3.5 text-[26px] font-bold font-stretch-112% tabular-nums">
        {formatRent(home)}{' '}
        <small className="text-[15px] font-[450] font-stretch-100%">a month. Fictional home.</small>
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-[22px] gap-y-[5px] text-[15px] tabular-nums">
        {facts.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-soft">{term}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 pt-[18px] laptop:mt-auto">
        <h2 className="wide mb-1.5 text-[17px] tracking-[-0.01em]">
          {has3d ? 'Stand in a room' : 'Rooms'}
        </h2>
        <RoomList home={home} current={room} onEnter={onEnter} disabled={!has3d} />
      </div>
    </section>
  );
}

function Pictures({ home }: { home: Home }) {
  return (
    <section
      aria-label="Pictures of the rooms"
      className="grid gap-0.5 border-y-2 border-ink bg-ink tablet:grid-cols-[1.55fr_1fr]"
    >
      {roomsToPicture(home)
        .slice(0, 3)
        .map((room, i) => (
          <RoomLink
            key={room.slug}
            home={home}
            room={room}
            evening={i === 1}
            large={i === 0}
            fromHome
          >
            <b className="font-[650]">{room.name}</b>, {formatRoomArea(home, room)}
            {i === 1 && ', evening'}
          </RoomLink>
        ))}
    </section>
  );
}

function Layout({ home }: { home: Home }) {
  const only = useMemo(() => [home], [home]);
  return (
    <section className="grid gap-[clamp(28px,5vw,72px)] px-page py-section laptop:grid-cols-[1fr_1.5fr]">
      <div>
        <h2 className="wide text-[clamp(28px,3.4vw,46px)]">How it is laid out</h2>
        <p className="my-[18px] max-w-[42ch] text-lg">{home.description}</p>
        <p className="max-w-[42ch]">
          Nobody will answer if you call about this one. It exists to show the floor-plan viewer.
        </p>
      </div>
      <CityMap
        city={home.city}
        homes={only}
        single
        label="Approximate location"
        className="h-[340px] tablet:h-[420px]"
      />
    </section>
  );
}

function Neighbours({ home }: { home: Home }) {
  const closestIn = (city: Home['city']) =>
    homesIn(city)
      .filter((other) => other !== home)
      .reduce((best, other) =>
        Math.abs(homeArea(other) - homeArea(home)) < Math.abs(homeArea(best) - homeArea(home))
          ? other
          : best,
      );
  const near = [closestIn('hong-kong'), closestIn('vancouver')].sort(
    (a, b) => homeArea(a) - homeArea(b),
  );
  return (
    <section className="bg-wash px-page py-section">
      <header className="mb-9 flex justify-between gap-8 max-tablet:flex-col max-tablet:gap-4 tablet:items-end">
        <h2 className="wide text-[clamp(28px,3.4vw,46px)]">Beside the closest in size</h2>
        <p className="max-w-[46ch]">One from each city, drawn at the same scale.</p>
      </header>
      <div className="flex flex-wrap items-end gap-[26px] scale-beside tablet:gap-[clamp(24px,4vw,64px)]">
        {[home, ...near].map((each) => (
          <Link
            key={each.id}
            to={paths.home(each)}
            aria-current={each === home ? 'page' : undefined}
            className="group text-[15px]"
            style={{ '--paint': each.paint } as CSSProperties}
          >
            <PlanDrawing plan={each.plan} />
            <b className="mt-3 block group-hover:underline">
              {each.name}
              {each === home && <span className="font-[450]"> (this one)</span>}
            </b>
            <span className="tabular-nums">
              {cities[each.city].name}. {formatHomeArea(each)}, {formatRent(each)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
