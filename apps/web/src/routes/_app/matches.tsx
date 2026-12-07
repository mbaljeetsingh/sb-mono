import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderScreen } from '@/components/placeholder-screen';

// PLACEHOLDER until the match list is ported (apps/app/pages/matches.vue).
export const Route = createFileRoute('/_app/matches')({
  head: () => ({ meta: [{ title: 'Matches · Scoreboard' }] }),
  component: () => <PlaceholderScreen title="Matches" />,
});
