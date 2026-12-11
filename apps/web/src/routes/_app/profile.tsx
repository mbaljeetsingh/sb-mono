import { createFileRoute } from '@tanstack/react-router';
import { ProfileScreen } from '@/features/profile/profile-screen';

// Not a public path on the web (lib/access.ts), so signed-out visitors go to
// sign-in; the app shows a signed-out Profile instead.
export const Route = createFileRoute('/_app/profile')({
  staticData: { title: 'Profile' },
  head: () => ({
    meta: [
      { title: 'Profile · Scoreboard' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: ProfileScreen,
});
