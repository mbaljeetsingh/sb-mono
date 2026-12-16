// The app's destinations, shared by the tab bar, the header and the More
// sheet. Home is the setup court (/new); History and Clubs are pages, and a
// club's own page (/c/$id) lights Clubs too.

export type NavTarget = {
  id: 'home' | 'history' | 'clubs' | 'account';
  label: string;
  to: '/new' | '/history' | '/clubs' | '/profile' | '/auth/signin';
};

export const HOME: NavTarget = { id: 'home', label: 'Home', to: '/new' };
export const HISTORY: NavTarget = {
  id: 'history',
  label: 'History',
  to: '/history',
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

/** The tab bar's tabs; More (the account, OBS links, settings) follows. */
export const navTargets: readonly NavTarget[] = [HOME, HISTORY, CLUBS];

// Pages the More sheet leads to: More lights up on them.
const MORE_PAGES = [
  '/profile',
  '/obs',
  '/privacy',
  '/terms',
  '/delete-account',
];

export const isMorePage = ({ pathname }: { pathname: string }): boolean =>
  MORE_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`)
  );

type Location = { pathname: string };

export function isNavActive(location: Location, target: NavTarget): boolean {
  const { pathname } = location;
  if (target.id === 'clubs') {
    return pathname === '/clubs' || pathname.startsWith('/c/');
  }
  return pathname === target.to || pathname.startsWith(`${target.to}/`);
}
