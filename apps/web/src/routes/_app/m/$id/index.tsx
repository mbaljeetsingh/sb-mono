import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderScreen } from '@/components/placeholder-screen';

// PLACEHOLDER until the match hub is ported (apps/app/pages/m/[id]/index.vue).
export const Route = createFileRoute('/_app/m/$id/')({
  component: () => <PlaceholderScreen title="Match" />,
});
