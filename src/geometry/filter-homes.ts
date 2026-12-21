import { cities, isCityId } from '../data/cities';
import { homes, homesIn } from '../data/homes';
import type { CityId, Home } from '../data/types';
import { homeArea } from './measure';

export type Sort = 'size' | 'rent' | 'value';
export type View = 'plans' | 'models';

export interface Filters {
  city: CityId | undefined;
  bedrooms: number | undefined;
  maxRent: number | undefined;
  sort: Sort;
  view: View;
}

/** Reads the filters from an address. Anything it does not know is ignored. */
export function readFilters(city: string | undefined, query: URLSearchParams): Filters {
  const known = isCityId(city) ? city : undefined;
  const bedrooms = query.get('beds');
  const max = Number(query.get('max'));
  const sort = query.get('sort');
  return {
    city: known,
    bedrooms: bedrooms && /^[0-3]$/.test(bedrooms) ? Number(bedrooms) : undefined,
    // Rents in two currencies cannot share a limit or an order.
    maxRent: known && cities[known].rentCaps.includes(max) ? max : undefined,
    sort: known && (sort === 'rent' || sort === 'value') ? sort : 'size',
    view: query.get('view') === 'models' ? 'models' : 'plans',
  };
}

const measures: Record<Sort, (home: Home) => number> = {
  size: homeArea,
  rent: (home) => home.rent,
  value: (home) => home.rent / homeArea(home),
};

export function filterHomes({ city, bedrooms, maxRent, sort }: Filters): readonly Home[] {
  const measure = measures[sort];
  return (city ? homesIn(city) : homes)
    .filter((home) => bedrooms === undefined || home.bedrooms === bedrooms)
    .filter((home) => maxRent === undefined || home.rent <= maxRent)
    .toSorted((a, b) => measure(a) - measure(b));
}
