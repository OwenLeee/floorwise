import type { City, CityId } from './types';

export const cities: Record<CityId, City> = {
  'hong-kong': {
    id: 'hong-kong',
    name: 'Hong Kong',
    currency: 'HK$',
    areaUnit: 'ft²',
    areaLabel: 'Saleable area',
    roomUnit: 'm²',
    rentCaps: [12000, 18000, 20000],
  },
  vancouver: {
    id: 'vancouver',
    name: 'Vancouver',
    currency: 'C$',
    areaUnit: 'sq ft',
    areaLabel: 'Interior area',
    roomUnit: 'sq ft',
    rentCaps: [2500, 4000, 5000],
  },
};

export const cityIds = Object.keys(cities) as CityId[];
export const isCityId = (value: string | undefined): value is CityId =>
  value !== undefined && Object.hasOwn(cities, value);
