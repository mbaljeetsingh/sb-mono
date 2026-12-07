import { createFileRoute } from '@tanstack/react-router';
import { ScoreboardScreen } from '@/features/broadcast/scoreboard-screen';
import { themeSearchSchema } from '@/features/broadcast/theme-search';

export const Route = createFileRoute('/m/$id/scoreboard')({
  validateSearch: themeSearchSchema,
  staticData: { forceLightTheme: true },
  head: () => ({ meta: [{ title: 'Scoreboard' }] }),
  component: ScoreboardRoute,
});

function ScoreboardRoute() {
  const { id } = Route.useParams();
  const { theme } = Route.useSearch();
  return <ScoreboardScreen matchId={id} themeOverride={theme} />;
}
