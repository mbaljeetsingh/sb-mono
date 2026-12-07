import { createFileRoute } from '@tanstack/react-router';
import { MatchesScreen } from '@/features/matches/matches-screen';

export const Route = createFileRoute('/_app/matches')({
  head: () => ({ meta: [{ title: 'Matches · Scoreboard' }] }),
  component: MatchesScreen,
});
