import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';

// Any /m/… URL no match route claims. Screens that find a match missing send
// the user here with the reason they know.
export const Route = createFileRoute('/m/$')({
  validateSearch: z.object({
    reason: z.enum(['expired', 'deleted', 'bad']).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Match not found · Scoreboard' }] }),
  component: MatchNotFoundRoute,
});

function MatchNotFoundRoute() {
  const { reason } = Route.useSearch();
  return <MatchNotFoundScreen reason={reason} />;
}
