import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { MatchScreen } from '@/features/match/match-screen';

// An index route, never m/$id.tsx: that would become the parent layout of
// /overlay, /scoreboard and /render. Layoutless: the court owns the screen.
// `?wt=` is a co-scorer token; `?score=1` asks for the court on an open
// (anonymous) match.
export const Route = createFileRoute('/m/$id/')({
  validateSearch: z.object({
    wt: z.string().min(1).optional().catch(undefined),
    score: z.literal(1).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Match · Scoreboard' }] }),
  component: MatchRoute,
});

function MatchRoute() {
  const { id } = Route.useParams();
  const { score } = Route.useSearch();
  return <MatchScreen key={id} matchId={id} isScoreRequested={score === 1} />;
}
