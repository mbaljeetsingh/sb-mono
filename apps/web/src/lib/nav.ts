// The app's destinations, shared by the tab bar, the header and the More
// sheet. Home is the setup court (/new); History is the same page with its
// match-history sheet open, so the two differ only by the search param.
// Clubs is the list of clubs; a club's own page (/c/$id) lights it too.

export type NavTarget = {
  id: 'home' | 'history' | 'clubs' | 'account';
  label: string;
  to: '/new' | '/clubs' | '/profile' | '/auth/signin';
  search?: { history: 1 };
};

export const HOME: NavTarget = { id: 'home', label: 'Home', to: '/new' };
export const HISTORY: NavTarget = {
  id: 'history',
  label: 'History',
  to: '/new',
  search: { history: 1 },
};

export const CLUBS: NavTarget = { id: 'clubs', label: 'Clubs', to: '/clubs' };

export const accountTarget = (isAuthenticated: boolean): NavTarget =>
  isAuthenticated
    ? { id: 'account', label: 'Profile', to: '/profile' }
    : { id: 'account', label: 'Sign in', to: '/auth/signin' };

/** Sign in's search from the page it was tapped on: come back there after.
 *  None from the landing page or another auth page (Home is the default). */
export const signInSearch = (location: {
  pathname: string;
  href: string;
}): { redirect: string } | undefined =>
  location.pathname === '/' || location.pathname.startsWith('/auth')
    ? undefined
    : { redirect: location.href };

export const navTargets = (isAuthenticated: boolean): NavTarget[] => [
  HOME,
  HISTORY,
  CLUBS,
  accountTarget(isAuthenticated),
];

type Location = { pathname: string; search: unknown };

const isHistoryOpen = (search: unknown) =>
  typeof search === 'object' &&
  search !== null &&
  String((search as Record<string, unknown>).history) === '1';

/** Home and History share `/new`, so the search param tells them apart. */
export function isNavActive(location: Location, target: NavTarget): boolean {
  const { pathname } = location;
  if (target.id === 'history') {
    return pathname === '/new' && isHistoryOpen(location.search);
  }
  if (target.id === 'clubs') {
    return pathname === '/clubs' || pathname.startsWith('/c/');
  }
  if (target.id === 'home') {
    return pathname === '/new' && !isHistoryOpen(location.search);
  }
  return pathname === target.to || pathname.startsWith(`${target.to}/`);
}
