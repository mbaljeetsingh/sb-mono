import { createFileRoute } from '@tanstack/react-router';
import { ClubsScreen } from '@/features/clubs/clubs-screen';

// Public (lib/access.ts): signed out it explains clubs and lists the ones
// this device opened.
export const Route = createFileRoute('/_app/clubs')({
  staticData: { title: 'Clubs' },
  head: () => ({ meta: [{ title: 'Clubs · Scoreboard' }] }),
  component: ClubsScreen,
});
