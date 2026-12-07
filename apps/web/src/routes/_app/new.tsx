import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { NewMatchScreen } from '@/features/new-match/new-match-screen';

export const Route = createFileRoute('/_app/new')({
  validateSearch: z.object({
    rematch: z.string().min(1).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'New match · Scoreboard' }] }),
  component: NewMatchRoute,
});

function NewMatchRoute() {
  const { rematch } = Route.useSearch();
  // Keyed so a rematch link followed from /new starts a fresh form.
  return <NewMatchScreen key={rematch ?? 'new'} rematchId={rematch} />;
}
