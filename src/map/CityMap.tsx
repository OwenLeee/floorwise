import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { cities } from '../data/cities';
import { homesIn } from '../data/homes';
import type { CityId, Home } from '../data/types';
import { formatRent, formatShortRent } from '../geometry/measure';
import type { MapEngine } from './engine';
import { type MapStatus, showMap } from './show-map';

interface CityMapProps {
  city: CityId;
  /** Homes with a pin. The map frames all of them. */
  homes: readonly Home[];
  label?: string;
  /** Show one home in its neighbourhood, with a pin that is only a marker. */
  single?: boolean;
  selected?: string | undefined;
  /** A home to bring into the picture if its pin is out of sight. */
  reveal?: string | undefined;
  onPoint?: (home: Home) => void;
  onPick?: (home: Home) => void;
  className?: string;
  children?: ReactNode;
}

/**
 * A live map with the homes' rents on it. If the live tiles fail or are slow, a drawn map from our
 * own server takes over with the same pins.
 */
export function CityMap({
  city,
  homes,
  label = `Map of ${cities[city].name}`,
  single = false,
  selected,
  reveal,
  onPoint,
  onPick,
  className = '',
  children,
}: CityMapProps) {
  const surface = useRef<HTMLDivElement>(null);
  const pins = useRef(new Map<string, HTMLElement>());
  const [engine, setEngine] = useState<MapEngine>();
  const [status, setStatus] = useState<MapStatus>('loading');

  const placePins = useRef(() => {});
  placePins.current = () => {
    if (!engine) {
      for (const pin of pins.current.values()) pin.style.visibility = 'hidden';
      return;
    }
    for (const home of homes) {
      const [left, top] = engine.toScreen(home);
      const pin = pins.current.get(home.id);
      if (!pin) continue;
      pin.style.transform = `translate(-50%, calc(-100% - 12px)) translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      pin.style.visibility = 'visible';
    }
  };

  useEffect(() => {
    const container = surface.current;
    if (!container) return;
    const options = { container, onMove: () => placePins.current(), pageScrolls: single };
    return showMap({
      async live(onLost) {
        const { createLiveMap } = await import('./live-map');
        return createLiveMap({ ...options, places: homesIn(city), onLost });
      },
      async drawn() {
        const { createDrawnMap } = await import('./drawn-map');
        return createDrawnMap(city, options);
      },
      show(next, now) {
        setEngine(next);
        setStatus(now);
      },
    });
  }, [city, single]);

  useEffect(() => {
    const first = homes[0];
    if (single && first) engine?.focus(first);
    else engine?.fit(homes.length > 0 ? homes : homesIn(city));
    placePins.current();
  }, [engine, homes, single, city]);

  useEffect(() => {
    const home = homes.find(({ id }) => id === reveal);
    const box = surface.current;
    if (!home || !engine || !box) return;
    const [left, top] = engine.toScreen(home);
    const inSight =
      left > 40 && left < box.clientWidth - 40 && top > 60 && top < box.clientHeight - 20;
    if (!inSight) engine.fit(homes);
  }, [reveal, engine, homes]);

  return (
    <section
      aria-label={label}
      data-map={status}
      className={`relative overflow-hidden bg-[#c9dfec] ${className}`}
    >
      <div className="absolute inset-0">
        {/* MapLibre's own style sheet makes this element `position: relative`. */}
        <div ref={surface} className="size-full" />
      </div>
      {homes.map((home) => {
        const common = {
          ref: (element: HTMLElement | null) => {
            if (element) pins.current.set(home.id, element);
            else pins.current.delete(home.id);
          },
          className: 'pin',
          style: { '--paint': home.paint, visibility: 'hidden' } as CSSProperties,
        };
        return single ? (
          <span key={home.id} {...common}>
            {formatShortRent(home)}
          </span>
        ) : (
          <button
            key={home.id}
            type="button"
            data-selected={selected === home.id}
            aria-label={`${formatShortRent(home)}: ${home.name}, ${formatRent(home)} a month`}
            onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint?.(home)}
            onClick={() => onPick?.(home)}
            {...common}
          >
            {formatShortRent(home)}
          </button>
        );
      })}
      <b className="absolute top-0 left-0 z-4 bg-ink px-[13px] py-[7px] text-sm font-[650] text-paper">
        {cities[city].name}
      </b>
      <div className="absolute top-3.5 right-3.5 z-4 grid bg-paper shadow-[0_0_0_2px_var(--color-ink)]">
        <button
          type="button"
          aria-label={`Zoom in on ${cities[city].name}`}
          onClick={() => engine?.zoomBy(1)}
          className="grid size-11 place-items-center hover:bg-wash"
        >
          <Icon name="plus" />
        </button>
        <button
          type="button"
          aria-label={`Zoom out of ${cities[city].name}`}
          onClick={() => engine?.zoomBy(-1)}
          className="grid size-11 place-items-center hover:bg-wash"
        >
          <Icon name="minus" />
        </button>
      </div>
      <p className="absolute right-0 bottom-0 z-4 bg-paper/90 px-[7px] py-[3px] text-[11px]">
        <a href="https://openfreemap.org">OpenFreeMap</a>{' '}
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> Data from{' '}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
      </p>
      {status === 'none' && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center">
          The map did not load. The list has every home.
        </p>
      )}
      {children}
    </section>
  );
}
