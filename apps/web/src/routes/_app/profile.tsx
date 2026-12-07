import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderScreen } from '@/components/placeholder-screen';

// PLACEHOLDER until the profile screen is ported (apps/app/pages/profile.vue).
// Not a public path (lib/access.ts), so signed-out visitors go to sign-in.
export const Route = createFileRoute('/_app/profile')({
  head: () => ({ meta: [{ title: 'Profile · Scoreboard' }] }),
  component: () => <PlaceholderScreen title="Profile" />,
});
