import { createFileRoute, redirect } from '@tanstack/react-router';
import { LandingScreen } from '@/features/landing/landing-screen';
import { isNative } from '@/lib/native';

const SETUP_PARAMS = ['rematch', 'history'];

// The landing page, for everyone; setup is at /new. The old setup links
// (/?rematch=, /?history=1) forward there with their query. The app opens
// on setup: the landing page sells the app the user already has.
export const Route = createFileRoute('/')({
  beforeLoad: ({ location }) => {
    const search = new URLSearchParams(location.searchStr);
    if (isNative || SETUP_PARAMS.some((key) => search.has(key))) {
      throw redirect({ href: `/new${location.searchStr}`, replace: true });
    }
  },
  head: () => ({
    meta: [{ title: 'Scoreboard — live scoring for racquet sports' }],
  }),
  component: LandingScreen,
});
