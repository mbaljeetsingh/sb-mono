import { createFileRoute } from '@tanstack/react-router';
import { MatchHubScreen } from '@/features/match/match-hub-screen';

export const Route = createFileRoute('/_app/m/$id/')({
  head: () => ({ meta: [{ title: 'Match · Scoreboard' }] }),
  component: MatchHubRoute,
});

function MatchHubRoute() {
  const { id } = Route.useParams();
  return <MatchHubScreen key={id} matchId={id} />;
}
