import { createFileRoute } from '@tanstack/react-router';
import { ControlScreen } from '@/features/control/control-screen';

// Layoutless: the scorer's surface owns the whole screen.
export const Route = createFileRoute('/m/$id/control')({
  head: () => ({ meta: [{ title: 'Score · Scoreboard' }] }),
  component: ControlRoute,
});

function ControlRoute() {
  const { id } = Route.useParams();
  return <ControlScreen key={id} matchId={id} />;
}
