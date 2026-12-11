import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { MatchHistorySheet } from '@/features/matches/match-history-sheet';
import { NewMatchScreen } from '@/features/new-match/new-match-screen';
import { useSetupClub } from '@/features/new-match/use-setup-club';

// Setup: the court to start a match on, home for anyone who has scored
// before. `?history=1` opens past matches over it (it was /matches);
// `?rematch=` prefills the court from a finished match; `?club=` starts a
// match in one of your clubs, its names in the picker. Without either, setup
// starts in the club of the last match started here (`sb:last-club`).
export const Route = createFileRoute('/new')({
  validateSearch: z.object({
    rematch: z.string().min(1).optional().catch(undefined),
    history: z.literal(1).optional().catch(undefined),
    club: z.string().min(1).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Scoreboard' }] }),
  component: HomeRoute,
});

function HomeRoute() {
  const { rematch, history, club } = Route.useSearch();
  const navigate = useNavigate({ from: '/new' });
  const clubId = useSetupClub(club, rematch);
  return (
    <>
      {/* Keyed so a rematch link followed from here starts a fresh form. */}
      <NewMatchScreen
        key={`${rematch ?? 'new'}:${clubId ?? ''}`}
        rematchId={rematch}
        clubId={clubId}
      />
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
