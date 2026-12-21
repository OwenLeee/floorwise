import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ghostButton, solidButton } from '../components/buttons';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { HomeStage } from '../components/HomeStage';
import { Icon } from '../components/Icon';
import { Lever } from '../components/Lever';
import { Main } from '../components/Main';
import { ModelPicture } from '../components/ModelPicture';
import { PlanDrawing } from '../components/PlanDrawing';
import { RoomLink } from '../components/RoomLink';
import { ScaleBar } from '../components/ScaleBar';
import type { StageStatus } from '../components/stage-context';
import { cities, cityIds } from '../data/cities';
import { findHome, homes, homesIn } from '../data/homes';
import type { Home } from '../data/types';
import { formatBedroomsInline, formatHomeArea, formatRent, homeArea } from '../geometry/measure';
import { findRoom } from '../geometry/rooms';
import { usePageGround, usePageTitle } from '../hooks/use-page';
import { paths } from '../routes';
import type { Insets } from '../three/camera';

const isHome = (home: Home | undefined): home is Home => home !== undefined;
/** Three from each city, in colours that look well beside each other. */
const featured = [
  'slipway-court',
  'sawmill-point',
  'clocktower-court',
  'blue-heron-row',
  'lotus-pond-house',
  'ropewalk-lofts',
]
  .map(findHome)
  .filter(isHome);

const averageArea = (list: readonly Home[]) =>
  list.reduce((sum, home) => sum + homeArea(home), 0) / list.length;
const areaRatio = averageArea(homesIn('vancouver')) / averageArea(homesIn('hong-kong'));

/** Keeps the landscape away from the headline: above the model on a phone, left of it otherwise. */
const landscape = (across: number, down: number, canvasWidth: number) =>
  canvasWidth <= 720 ? down < 1.15 && down > -1.5 : across > -1.12 && down > -1.75;

export default function Landing() {
  usePageTitle('Floorwise: twelve homes you can stand inside');
  return (
    <Hero>
      <Lineup />
      <Rooms />
      <About />
    </Hero>
  );
}

function Hero({ children }: { children: React.ReactNode }) {
  const [home, setHome] = useState<Home>(() => featured[0] ?? (homes[0] as Home));
  usePageGround(home.paint);
  const [status, setStatus] = useState<StageStatus>('loading');
  const copy = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const insets = useCallback((width: number, height: number): Insets => {
    if (width > 720) return { top: 0.09, right: 0.05, bottom: 0.17, left: 0.45 };
    // On a phone the model gets whatever the text above and the controls below leave free.
    return {
      top: ((copy.current?.offsetHeight ?? 0) + 46) / height,
      right: 0.06,
      bottom: ((base.current?.offsetHeight ?? 0) + 20) / height,
      left: 0.06,
    };
  }, []);

  return (
    <>
      <Header />
      <Main>
        <HomeStage
          home={home}
          storey={home.plan.storeys.length - 1}
          insets={insets}
          landscape={landscape}
          onStatus={setStatus}
          className="flex h-[max(660px,min(calc(100svh-64px),840px))] flex-col tablet:h-[max(600px,min(calc(100vh-78px),860px))]"
        >
          <div
            ref={copy}
            className="pointer-events-none relative px-page pt-[18px] tablet:max-w-[min(47vw,680px)] tablet:pt-[clamp(12px,4vh,48px)]"
          >
            <h1 className="wide text-[clamp(33px,9.6vw,44px)] tablet:text-[clamp(40px,5vw,80px)]">
              Twelve homes you can stand inside
            </h1>
            <p className="mt-3 text-lg leading-[1.3] text-balance font-[650] tablet:mt-[22px] tablet:max-w-[24ch] tablet:text-[clamp(20px,1.75vw,25px)]">
              Walk through the floor plan before you visit.
            </p>
            <p className="mt-1.5 mb-3.5 max-w-[42ch] text-[15px] leading-[1.4] tablet:mt-3 tablet:mb-[26px] tablet:max-w-[36ch] tablet:text-[17px] tablet:leading-normal">
              Six in Hong Kong, six in Vancouver, all drawn at one scale.{' '}
              {status === 'unavailable'
                ? 'This browser cannot show the 3D models, so here are the measured plans.'
                : 'Slide the walls up, pick a room and look out of the window.'}
            </p>
            <Link to={paths.allHomes} className={`${solidButton} pointer-events-auto`}>
              Browse {homes.length} homes <Icon name="right" />
            </Link>
          </div>

          <div
            ref={base}
            className="pointer-events-none relative mt-auto flex flex-col gap-2.5 px-page pb-[18px] *:pointer-events-auto tablet:flex-row tablet:items-end tablet:justify-between tablet:gap-7 tablet:pb-[26px]"
          >
            <div className="text-[15px] leading-[1.35]">
              <HomeSwitcher current={home} onChange={setHome} />
              <div aria-live="polite">
                <Link
                  to={paths.home(home)}
                  className="block text-lg font-bold underline underline-offset-4"
                >
                  {home.name}, {cities[home.city].name}
                </Link>
                <span className="tabular-nums">
                  {formatHomeArea(home)}, {formatBedroomsInline(home.bedrooms)}, {formatRent(home)}{' '}
                  a month
                </span>
              </div>
            </div>
            <Lever />
          </div>
        </HomeStage>
        {children}
      </Main>
      <Footer />
    </>
  );
}

function HomeSwitcher({ current, onChange }: { current: Home; onChange: (home: Home) => void }) {
  return (
    <fieldset className="mb-2 flex pr-0.5 tablet:mb-2.5">
      <legend className="sr-only">Choose a home</legend>
      {featured.map((home) => {
        const isOn = home === current;
        const ring = 'inset 0 0 0 2px var(--color-ink)';
        return (
          <button
            key={home.id}
            type="button"
            aria-label={`${home.name}, ${cities[home.city].name}`}
            aria-pressed={isOn}
            onClick={() => onChange(home)}
            className="-mr-0.5 h-11 flex-1 tablet:w-11 tablet:flex-none"
            style={{
              backgroundColor: home.paint,
              boxShadow: isOn
                ? `${ring}, inset 0 0 0 7px ${home.paint}, inset 0 0 0 30px var(--color-ink)`
                : ring,
            }}
          />
        );
      })}
    </fieldset>
  );
}

function Lineup() {
  return (
    <section className="px-page py-section scale-lineup">
      <header className="mb-9 flex justify-between gap-8 max-tablet:flex-col max-tablet:gap-4 tablet:items-end">
        <h2 className="wide text-[clamp(28px,3.4vw,46px)]">Two cities, one scale</h2>
        <p className="max-w-[46ch]">
          Each row runs from smallest to largest. The Vancouver homes average {areaRatio.toFixed(1)}{' '}
          times the floor area of the Hong Kong ones.
        </p>
      </header>
      {cityIds.map((city) => (
        <div key={city} className="mb-[52px]">
          <h3 className="wide mb-[26px] border-t-2 border-ink pt-3.5 text-xl tracking-[-0.015em]">
            <Link to={paths.city(city)} className="hover:underline">
              {cities[city].name}
            </Link>
          </h3>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-[30px] tablet:justify-between tablet:gap-x-[22px] tablet:gap-y-[38px]">
            {[...homesIn(city)]
              .sort((a, b) => homeArea(a) - homeArea(b))
              .map((home) => (
                <Link
                  key={home.id}
                  to={paths.home(home)}
                  className="group block text-sm leading-[1.3]"
                  style={{ '--paint': home.paint } as CSSProperties}
                >
                  <PlanDrawing
                    plan={home.plan}
                    className="transition-transform duration-350 ease-settle group-hover:-translate-y-1.5"
                  />
                  <b className="mt-2.5 block group-hover:underline">{home.name}</b>
                  <span className="tabular-nums">
                    {formatHomeArea(home)}, {formatRent(home)}
                  </span>
                </Link>
              ))}
          </div>
        </div>
      ))}
      <ScaleBar className="-mt-4" />
    </section>
  );
}

const rooms = [
  { homeId: 'slipway-court', slug: 'main-bedroom', evening: false },
  { homeId: 'floatplane-place', slug: 'living-and-dining', evening: false },
  { homeId: 'clocktower-court', slug: 'living-room', evening: true },
];

function Rooms() {
  return (
    <section
      aria-label="Three rooms to stand in"
      className="grid gap-0.5 border-y-2 border-ink bg-ink tablet:grid-cols-[1.55fr_1fr]"
    >
      {rooms.map(({ homeId, slug, evening }, i) => {
        const home = findHome(homeId);
        const room = home && findRoom(home, slug);
        if (!home || !room) return null;
        return (
          <RoomLink key={homeId} home={home} room={room} evening={evening} large={i === 0}>
            <b className="font-[650]">{room.name}</b>, {home.name}
            {evening && ', evening'}
          </RoomLink>
        );
      })}
    </section>
  );
}

function About() {
  const section = useRef<HTMLElement>(null);
  const { hash, key } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is new each time the link is used
  useEffect(() => {
    if (hash === '#about') section.current?.scrollIntoView();
  }, [hash, key]);
  const example = findHome('driftwood-tower') ?? (homes[0] as Home);
  return (
    <section
      ref={section}
      id="about"
      className="grid items-center gap-[clamp(32px,6vw,96px)] bg-ink px-page py-section text-paper [--focus:#fff] laptop:grid-cols-[1fr_1.1fr]"
    >
      <div className="[&_p]:mt-[18px] [&_p]:max-w-[56ch] [&_p]:text-moonlight">
        <h2 className="wide text-[clamp(28px,3.4vw,46px)]">One plan file, drawn twice</h2>
        <p>
          Each home is a short list of walls, doors, windows and furniture in metres. The same list
          draws the plan, raises the model and works out every room area on this site.
        </p>
        <p>
          What you see outside is drawn from a second short list: which way each home faces, how
          high it sits, and what stands around it. It is an impression of the district, not the real
          view.
        </p>
        <p>
          There are no photographs, no login and no server. Every home is fictional, so nobody will
          answer if you try to rent one.
        </p>
        <div className="mt-[30px] flex flex-wrap gap-3">
          <a
            className={`${ghostButton} hover:bg-moonlight hover:text-ink`}
            href="https://github.com/OwenLeee/floorwise"
          >
            Read the code
          </a>
          <a
            className="inline-flex min-h-12 items-center px-5 font-[650] shadow-[inset_0_0_0_2px_#fff] hover:bg-paper hover:text-ink"
            href="https://owenlee.dev"
          >
            Visit owenlee.dev
          </a>
        </div>
      </div>
      <figure>
        <div
          className="grid grid-cols-2 items-center"
          style={{ '--paint': example.paint, backgroundColor: example.paint } as CSSProperties}
        >
          <div className="aspect-[4/5] p-[14%]">
            <PlanDrawing plan={example.plan} storey={0} fit />
          </div>
          <ModelPicture
            home={example}
            width={800}
            height={1000}
            pixelsPerMetre={52}
            className="aspect-[4/5]"
          />
        </div>
        <figcaption className="mt-2.5 text-sm text-moonlight">
          {example.name}: the drawing and the model, from the same list.
        </figcaption>
      </figure>
    </section>
  );
}
