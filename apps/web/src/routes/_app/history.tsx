import { createFileRoute } from '@tanstack/react-router';
import { HistoryScreen } from '@/features/matches/history-screen';

// Public (lib/access.ts): signed out it lists the matches scored on this
// device; signed in, the account's too.
export const Route = createFileRoute('/_app/history')({
  staticData: { title: 'History' },
  head: () => ({
    meta: [
      { title: 'History · Scoreboard' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: HistoryScreen,
});
