import { createFileRoute } from '@tanstack/react-router';
import { ObsLinksScreen } from '@/features/obs/obs-links-screen';

// Not a public path (lib/access.ts): the links belong to an account, so
// signed-out visitors go to sign-in and come back here.
export const Route = createFileRoute('/_app/obs')({
  head: () => ({
    meta: [
      { title: 'OBS links · Scoreboard' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: ObsLinksScreen,
});
