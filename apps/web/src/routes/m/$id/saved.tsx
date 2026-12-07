import { createFileRoute } from '@tanstack/react-router';
import { SavedScreen } from '@/features/match/saved-screen';

// Layoutless: a full-screen result card.
export const Route = createFileRoute('/m/$id/saved')({
  head: () => ({ meta: [{ title: 'Result saved · Scoreboard' }] }),
  component: SavedRoute,
});

function SavedRoute() {
  const { id } = Route.useParams();
  return <SavedScreen key={id} matchId={id} />;
}
