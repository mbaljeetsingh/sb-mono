import { createFileRoute, redirect } from '@tanstack/react-router';
import { LandingScreen } from '@/features/landing/landing-screen';

const SETUP_PARAMS = ['rematch', 'history'];

// The landing page, for everyone; setup is at /new. The old setup links
// (/?rematch=, /?history=1) forward there with their query.
export const Route = createFileRoute('/')({
  beforeLoad: ({ location }) => {
    const search = new URLSearchParams(location.searchStr);
    if (SETUP_PARAMS.some((key) => search.has(key))) {
      throw redirect({ href: `/new${location.searchStr}`, replace: true });
    }
  },
  head: () => ({
    meta: [{ title: 'Scoreboard — live scoring for racquet sports' }],
  }),
  component: LandingScreen,
});
