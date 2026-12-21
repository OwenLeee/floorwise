import { type CSSProperties, useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { solidButton } from '../components/buttons';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Main } from '../components/Main';
import { ModelPicture } from '../components/ModelPicture';
import { PlanDrawing } from '../components/PlanDrawing';
import { ScaleBar } from '../components/ScaleBar';
import { Segmented } from '../components/Segmented';
import { cities, cityIds, isCityId } from '../data/cities';
import { homes, homesIn } from '../data/homes';
import type { CityId, Home } from '../data/types';
import { type Filters, filterHomes, readFilters, type View } from '../geometry/filter-homes';
import {
  formatBedrooms,
  formatBedroomsInline,
  formatHomeArea,
  formatRent,
} from '../geometry/measure';
import { useIsPhone, usePrefersStillness } from '../hooks/use-media';
import { usePageGround, usePageTitle } from '../hooks/use-page';
import { CityMap } from '../map/CityMap';
import { paths } from '../routes';

export default function Results({ city }: { city?: CityId }) {
  usePageGround(undefined);
  usePageTitle(`Homes in ${city ? cities[city].name : 'Hong Kong and Vancouver'} | Floorwise`);

  const [query, setQuery] = useSearchParams();
  const filters = useMemo(() => readFilters(city, query), [city, query]);
  const found = useMemo(() => filterHomes(filters), [filters]);
  const shownCities = city ? [city] : cityIds;

  const isPhone = useIsPhone();
  const prefersStillness = usePrefersStillness();
  const [phoneShowsMap, setPhoneShowsMap] = useState(false);
  const [selected, setSelected] = useState<Home>();
  const [reveal, setReveal] = useState<Home>();
  const list = useRef<HTMLElement>(null);
  const split = useRef<HTMLDivElement>(null);

  const change = (changes: Record<string, string | undefined>) => {
    setSelected(undefined);
    setQuery(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  const pointAtTile = useCallback((home: Home) => {
    setSelected(home);
    setReveal(home);
  }, []);
  const pointAtPin = useCallback((home: Home) => {
    setSelected(home);
    setReveal(undefined);
  }, []);
  const pickPin = (home: Home) => {
    pointAtPin(home);
    if (isPhone) return;
    list.current
      ?.querySelector(`[data-home="${home.id}"]`)
      ?.scrollIntoView({ behavior: prefersStillness ? 'auto' : 'smooth', block: 'center' });
  };

  const showsList = !isPhone || !phoneShowsMap;
  const showsMap = !isPhone || phoneShowsMap;

  return (
    <>
      <Header city={city} isCityPage />
      <Main>
        <h1 className="sr-only">Homes in {city ? cities[city].name : 'Hong Kong and Vancouver'}</h1>
        <Question filters={filters} onChange={change} />

        <div
          ref={split}
          className="grid border-t-2 border-ink max-tablet:block tablet:grid-cols-2 laptop:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)]"
        >
          {showsList && (
            <section
              ref={list}
              aria-label="Results"
              className="scale-tiles px-page pt-[18px] pb-7 tablet:pb-16"
            >
              <div className="mb-[18px] flex items-center justify-between gap-2.5 text-sm tablet:gap-4 tablet:text-[15px]">
                <b aria-live="polite">
                  {found.length} {found.length === 1 ? 'home' : 'homes'}
                </b>
                <ScaleBar className={filters.view === 'plans' ? '' : 'invisible'} />
                <SortSelect filters={filters} onChange={change} />
              </div>
              {found.length === 0 && <NoneFound city={city} onClear={change} />}
              <div className="grid gap-11">
                {shownCities.map((id) => {
                  const inCity = found.filter((home) => home.city === id);
                  if (inCity.length === 0) return null;
                  return (
                    <div key={id}>
                      {!city && <h2 className="wide mb-[26px] text-[22px]">{cities[id].name}</h2>}
                      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(310px,100%),1fr))] gap-x-[18px] gap-y-[26px]">
                        {inCity.map((home) => (
                          <Tile
                            key={home.id}
                            home={home}
                            view={filters.view}
                            selected={selected === home}
                            onPoint={pointAtTile}
                          />
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {showsMap && (
            <div
              className={`grid gap-0.5 bg-ink max-tablet:h-[max(480px,calc(100svh-130px))] tablet:sticky tablet:top-14 tablet:h-[min(calc(100vh-56px),860px)] ${city ? '' : 'grid-rows-2'}`}
            >
              {shownCities.map((id) => (
                <ResultsMap
                  key={id}
                  city={id}
                  found={found}
                  selected={selected}
                  reveal={reveal}
                  onPoint={isPhone ? undefined : pointAtPin}
                  onPick={pickPin}
                >
                  {isPhone && selected?.city === id && (
                    <Peek home={selected} aboveSwitch={shownCities.at(-1) === id} />
                  )}
                </ResultsMap>
              ))}
            </div>
          )}
        </div>
        {isPhone && (
          <div className={`sticky bottom-4 z-6 mx-auto w-max ${phoneShowsMap ? '-mt-18' : ''}`}>
            <Segmented
              label="Show"
              options={[
                { value: 'list', label: 'List' },
                { value: 'map', label: 'Map' },
              ]}
              value={phoneShowsMap ? 'map' : 'list'}
              onChange={(value) => {
                setPhoneShowsMap(value === 'map');
                window.scrollTo(0, value === 'map' ? (split.current?.offsetTop ?? 0) - 54 : 0);
              }}
              className="*:min-h-12 *:min-w-20"
            />
          </div>
        )}
      </Main>
      <Footer />
    </>
  );
}

interface FilterProps {
  filters: Filters;
  onChange: (changes: Record<string, string | undefined>) => void;
}

/** The filters, as one sentence. */
function Question({ filters, onChange }: FilterProps) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const { city } = filters;

  const goToCity = (value: string) => {
    const next = new URLSearchParams(query);
    // A limit in one currency means nothing in the other.
    next.delete('max');
    const pathname = isCityId(value) ? paths.city(value) : paths.allHomes;
    navigate({ pathname, search: next.toString() });
  };

  return (
    <section
      aria-label="Filters"
      className="flex justify-between gap-8 px-page pt-[26px] pb-[22px] max-tablet:flex-col max-tablet:items-start max-tablet:gap-3.5 max-tablet:pb-[18px] tablet:items-end"
    >
      <div className="flex-1 text-[22px] leading-[1.75] font-[650] font-stretch-112% tracking-[-0.015em] tablet:text-[clamp(23px,2.1vw,31px)] tablet:leading-[1.55]">
        Show{' '}
        <select
          aria-label="Bedrooms"
          className="sentence-select"
          value={filters.bedrooms ?? ''}
          onChange={(event) => onChange({ beds: event.target.value })}
        >
          <option value="">any size</option>
          <option value="0">studios</option>
          <option value="1">one bedroom</option>
          <option value="2">two bedrooms</option>
          <option value="3">three bedrooms</option>
        </select>{' '}
        in{' '}
        <select
          aria-label="City"
          className="sentence-select"
          value={city ?? ''}
          onChange={(event) => goToCity(event.target.value)}
        >
          <option value="">both cities</option>
          {cityIds.map((id) => (
            <option key={id} value={id}>
              {cities[id].name}
            </option>
          ))}
        </select>
        {city && (
          <>
            {' '}
            for{' '}
            <select
              aria-label="Highest rent"
              className="sentence-select"
              value={filters.maxRent ?? ''}
              onChange={(event) => onChange({ max: event.target.value })}
            >
              <option value="">any rent</option>
              {cities[city].rentCaps.map((cap) => (
                <option key={cap} value={cap}>
                  up to {cities[city].currency}
                  {cap.toLocaleString('en-CA')}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <Segmented<View>
        label="Draw homes as"
        options={[
          { value: 'plans', label: 'Plans' },
          { value: 'models', label: 'Models' },
        ]}
        value={filters.view}
        onChange={(view) => onChange({ view: view === 'plans' ? undefined : view })}
      />
    </section>
  );
}

function SortSelect({ filters, onChange }: FilterProps) {
  if (!filters.city) return <span>Smallest first</span>;
  return (
    <label className="whitespace-nowrap">
      Sort by{' '}
      <select
        className="field-sizing-content min-h-11 font-semibold underline underline-offset-4"
        value={filters.sort}
        onChange={(event) =>
          onChange({ sort: event.target.value === 'size' ? undefined : event.target.value })
        }
      >
        <option value="size">size</option>
        <option value="rent">rent</option>
        <option value="value">rent per {cities[filters.city].areaUnit}</option>
      </select>
    </label>
  );
}

function NoneFound({
  city,
  onClear,
}: {
  city: CityId | undefined;
  onClear: FilterProps['onChange'];
}) {
  const where = city ? `${homesIn(city).length} in ${cities[city].name}` : homes.length;
  return (
    <div className="max-w-[36ch] py-[60px]">
      <h2 className="wide text-[clamp(28px,3.4vw,46px)]">No home fits that</h2>
      <p className="mt-3 mb-[22px]">
        There are only {where} in this demo. {city && 'Raise the rent, or change the size.'}
      </p>
      <button
        type="button"
        className={solidButton}
        onClick={() => onClear({ beds: undefined, max: undefined })}
      >
        Clear filters
      </button>
    </div>
  );
}

interface TileProps {
  home: Home;
  view: View;
  selected: boolean;
  onPoint: (home: Home) => void;
}

function Tile({ home, view, selected, onPoint }: TileProps) {
  return (
    <li>
      <Link
        to={paths.home(home)}
        data-home={home.id}
        onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(home)}
        onFocus={() => onPoint(home)}
        className="group block scroll-my-[90px]"
        style={{ '--paint': home.paint } as CSSProperties}
      >
        <div
          className={`relative grid h-[270px] place-items-center overflow-hidden bg-paint ${selected ? 'outline-5 -outline-offset-5 outline-ink' : ''}`}
        >
          {view === 'plans' ? (
            <PlanDrawing plan={home.plan} className="drop-shadow-[0_5px_7px_#17193b33]" />
          ) : (
            // Wider than most tiles, so it hangs from the middle and never stretches the column.
            <ModelPicture
              home={home}
              width={720}
              height={560}
              className="absolute top-1/2 left-1/2 h-[280px] w-[360px] -translate-1/2"
            />
          )}
        </div>
        <div className="mt-2.5 flex justify-between gap-3 text-[17px] font-bold">
          <span className="group-hover:underline">{home.name}</span>
          <span className="tabular-nums">{formatRent(home)}</span>
        </div>
        <div className="text-[15px] text-soft tabular-nums">
          {home.district}. {formatBedrooms(home.bedrooms)}, {formatHomeArea(home)}
        </div>
      </Link>
    </li>
  );
}

interface ResultsMapProps {
  city: CityId;
  found: readonly Home[];
  selected: Home | undefined;
  reveal: Home | undefined;
  onPoint: ((home: Home) => void) | undefined;
  onPick: (home: Home) => void;
  children: React.ReactNode;
}

function ResultsMap({ city, found, selected, reveal, onPoint, onPick, children }: ResultsMapProps) {
  const pins = useMemo(() => found.filter((home) => home.city === city), [found, city]);
  return (
    <CityMap
      city={city}
      homes={pins}
      selected={selected?.id}
      reveal={reveal?.id}
      onPick={onPick}
      {...(onPoint && { onPoint })}
      className="min-h-0"
    >
      {children}
    </CityMap>
  );
}

/** On a phone, a pin opens a short card on the map instead of moving the list. */
function Peek({ home, aboveSwitch }: { home: Home; aboveSwitch: boolean }) {
  return (
    <Link
      to={paths.home(home)}
      className={`absolute inset-x-3.5 z-5 flex max-w-[400px] bg-paper shadow-[0_0_0_2px_var(--color-ink)] ${aboveSwitch ? 'bottom-22' : 'bottom-[34px]'}`}
      style={{ '--paint': home.paint } as CSSProperties}
    >
      <div className="h-26 w-[124px] flex-none bg-paint p-2.5">
        <PlanDrawing plan={home.plan} fit />
      </div>
      <div className="px-3.5 py-3 text-sm leading-[1.35]">
        <b className="block text-base">{home.name}</b>
        {home.district}
        <br />
        <span className="tabular-nums">
          {formatRent(home)} a month
          <br />
          {formatHomeArea(home)}, {formatBedroomsInline(home.bedrooms)}
        </span>
      </div>
    </Link>
  );
}
