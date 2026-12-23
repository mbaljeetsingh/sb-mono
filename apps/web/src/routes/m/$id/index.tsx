import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { MatchScreen } from '@/features/match/match-screen';

// An index route, never m/$id.tsx: that would become the parent layout of
// /overlay and the redirects. Layoutless: the court owns the screen.
// `?wt=` is the scorer key from the hand-over QR.
export const Route = createFileRoute('/m/$id/')({
  validateSearch: z.object({
    wt: z.string().min(1).optional().catch(undefined),
  }),
  staticData: { hidesUpdateToast: true },
  head: () => ({ meta: [{ title: 'Match · Scoreboard' }] }),
  component: MatchRoute,
});

function MatchRoute() {
  const { id } = Route.useParams();
  return <MatchScreen key={id} matchId={id} />;
}
