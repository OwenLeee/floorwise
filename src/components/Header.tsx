import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { cities, cityIds } from '../data/cities';
import { homes, homesIn } from '../data/homes';
import type { CityId } from '../data/types';
import { paths } from '../routes';
import { LogoMark } from './Logo';

const DEMO_LINE = 'Portfolio demo. Every home is fictional.';

interface HeaderProps {
  /** The city that this page belongs to. */
  city?: CityId | undefined;
  /** True on a results page, where the link leads to the page itself. */
  isCityPage?: boolean;
}

export function Header({ city, isCityPage = false }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const [slim, setSlim] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setSlim(window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: close on every change of address
  useEffect(() => setOpen(false), [location]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const links = [
    { to: paths.allHomes, label: 'All homes', count: homes.length, current: isCityPage && !city },
    ...cityIds.map((id) => ({
      to: paths.city(id),
      label: cities[id].name,
      count: homesIn(id).length,
      current: city === id,
    })),
    { to: paths.about, label: 'About this demo', count: undefined, current: false },
  ];
  const currentValue = isCityPage ? 'page' : 'true';

  return (
    <header
      ref={header}
      className="sticky top-0 z-20 bg-ground transition-colors duration-500 ease-settle"
    >
      <div
        className={`wall flex items-stretch pl-page transition-[min-height] duration-300 ease-settle tablet:pr-page ${slim ? 'min-h-[54px] tablet:min-h-14' : 'min-h-16 tablet:min-h-[78px]'}`}
      >
        <Link
          to={paths.landing}
          aria-label="Floorwise, start"
          className={`mr-auto flex items-center gap-[11px] pb-1.5 font-extrabold font-stretch-125% tracking-[-0.03em] tablet:mr-[clamp(20px,3.4vw,56px)] tablet:gap-[13px] ${slim ? 'text-[21px] tablet:text-[19px]' : 'text-[21px] tablet:text-[23px]'}`}
        >
          <LogoMark
            className={`flex-none transition-[width,height] duration-300 ease-settle ${slim ? 'size-8' : 'size-[38px] tablet:size-[46px]'}`}
          />
          <span>Floorwise</span>
        </Link>

        <nav aria-label="Main" className="flex items-stretch max-tablet:hidden">
          {links.map(({ to, label, count, current }) => (
            <Link
              key={to}
              to={to}
              aria-current={current ? currentValue : undefined}
              className="doorway group flex items-center gap-[7px] pr-5 pb-1.5 pl-[18px] font-semibold whitespace-nowrap aria-[current]:font-[750]"
            >
              <span className="decoration-2 underline-offset-4 group-hover:underline">{label}</span>
              {count !== undefined && (
                <span className="text-sm font-medium tabular-nums">{count}</span>
              )}
            </Link>
          ))}
        </nav>
        <p className="ml-auto self-center pb-1.5 text-right text-sm max-wide:hidden">{DEMO_LINE}</p>

        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
          className="doorway flex min-w-24 items-center pr-5 pb-1.5 pl-[18px] font-[650] tablet:hidden"
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      <div
        id="menu"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b-6 border-ink bg-paper tablet:hidden"
      >
        <nav aria-label="Menu">
          {links.map(({ to, label, count, current }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              aria-current={current ? currentValue : undefined}
              className="flex min-h-[58px] items-center border-b border-line pr-5 pl-[26px] text-[19px] font-semibold aria-[current]:bg-ink aria-[current]:text-paper"
            >
              {label}
              {count !== undefined && (
                <span className="ml-auto text-base font-medium">{count}</span>
              )}
            </Link>
          ))}
        </nav>
        <p className="px-[26px] pt-3.5 pb-4 text-[15px]">{DEMO_LINE}</p>
      </div>
    </header>
  );
}
