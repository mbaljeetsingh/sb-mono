import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderScreen } from '@/components/placeholder-screen';

// PLACEHOLDER until the match-setup screen is ported (apps/app/pages/new.vue).
export const Route = createFileRoute('/_app/new')({
  head: () => ({ meta: [{ title: 'New match · Scoreboard' }] }),
  component: () => <PlaceholderScreen title="New match" />,
});
