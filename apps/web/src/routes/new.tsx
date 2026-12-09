import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { MatchHistorySheet } from '@/features/matches/match-history-sheet';
import { NewMatchScreen } from '@/features/new-match/new-match-screen';

// Setup: the court to start a match on, home for anyone who has scored
// before. `?history=1` opens past matches over it (it was /matches);
// `?rematch=` prefills the court from a finished match.
export const Route = createFileRoute('/new')({
  validateSearch: z.object({
    rematch: z.string().min(1).optional().catch(undefined),
    history: z.literal(1).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Scoreboard' }] }),
  component: HomeRoute,
});

function HomeRoute() {
  const { rematch, history } = Route.useSearch();
  const navigate = useNavigate({ from: '/new' });
  return (
    <>
      {/* Keyed so a rematch link followed from here starts a fresh form. */}
      <NewMatchScreen key={rematch ?? 'new'} rematchId={rematch} />
      <MatchHistorySheet
        isOpen={history === 1}
        onOpenChange={(isOpen) =>
          void navigate({
            search: (prev) => ({ ...prev, history: isOpen ? 1 : undefined }),
            replace: !isOpen,
          })
        }
      />
    </>
  );
}
