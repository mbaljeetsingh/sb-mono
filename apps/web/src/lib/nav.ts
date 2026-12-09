// The app's three destinations, shared by the tab bar, the header and the
// More sheet. Home is the setup court (/new); History is the same page with its
// match-history sheet open, so the two differ only by the search param.

export type NavTarget = {
  id: 'home' | 'history' | 'account';
  label: string;
  to: '/new' | '/profile' | '/auth/signin';
  search?: { history: 1 };
};

export const HOME: NavTarget = { id: 'home', label: 'Home', to: '/new' };
export const HISTORY: NavTarget = {
  id: 'history',
  label: 'History',
  to: '/new',
  search: { history: 1 },
};

export const accountTarget = (isAuthenticated: boolean): NavTarget =>
  isAuthenticated
    ? { id: 'account', label: 'Profile', to: '/profile' }
    : { id: 'account', label: 'Sign in', to: '/auth/signin' };

export const navTargets = (isAuthenticated: boolean): NavTarget[] => [
  HOME,
  HISTORY,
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
  if (target.id === 'home') {
    return pathname === '/new' && !isHistoryOpen(location.search);
  }
  return pathname === target.to || pathname.startsWith(`${target.to}/`);
}
