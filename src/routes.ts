import type { CityId, Home } from './data/types';
import type { StandableRoom } from './geometry/rooms';

/** History state that a home's page leaves for the viewer. */
export const FROM_HOME = 'from-home';

/** Every address in the site is made here. */
export const paths = {
  landing: '/',
  about: '/#about',
  allHomes: '/homes',
  city: (city: CityId) => `/homes/${city}`,
  home: (home: Home) => `/homes/${home.id}`,
  plan(
    home: Home,
    { room, evening }: { room?: StandableRoom | undefined; evening?: boolean } = {},
  ) {
    const query = new URLSearchParams();
    if (room) query.set('room', room.slug);
    if (evening) query.set('time', 'evening');
    const search = query.size > 0 ? `?${query}` : '';
    return `/homes/${home.id}/plan${search}`;
  },
};
