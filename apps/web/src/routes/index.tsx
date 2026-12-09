import { createFileRoute, redirect } from '@tanstack/react-router';
import { syncClient } from '@/data/sync';
import { LandingScreen } from '@/features/landing/landing-screen';
import { useAuthStore } from '@/stores/auth';

const SETUP_PARAMS = ['rematch', 'history'];

// The landing page, for first visits. Anyone who has scored on this device or
// is signed in goes straight to setup (/new), and the old setup links
// (/?rematch=, /?history=1) keep working.
export const Route = createFileRoute('/')({
  beforeLoad: async ({ location }) => {
    if (typeof window === 'undefined') return;
    const search = new URLSearchParams(location.searchStr);
    const isSetupLink = SETUP_PARAMS.some((key) => search.has(key));
    const isReturning =
      isSetupLink ||
      useAuthStore.getState().user !== null ||
      (await syncClient.listScoredMatchIds().catch(() => [])).length > 0;
    if (isReturning) {
      throw redirect({ href: `/new${location.searchStr}`, replace: true });
    }
  },
  head: () => ({
    meta: [{ title: 'Scoreboard — live scoring for racquet sports' }],
  }),
  component: LandingScreen,
});
