import { createFileRoute } from '@tanstack/react-router';
import { ProfileScreen } from '@/features/profile/profile-screen';

// Not a public path (lib/access.ts), so signed-out visitors go to sign-in.
export const Route = createFileRoute('/_app/profile')({
  head: () => ({
    meta: [
      { title: 'Profile · Scoreboard' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: ProfileScreen,
});
