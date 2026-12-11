import { prefKeys } from '@sb/app';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { z } from 'zod';
import { MatchHistorySheet } from '@/features/matches/match-history-sheet';
import { NewMatchScreen } from '@/features/new-match/new-match-screen';
import { useLocalStorage, writeStorage } from '@/hooks/use-local-storage';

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
  // Read as state: picking "No club" writes it without changing the URL.
  const [lastClub] = useLocalStorage<unknown>(prefKeys.lastClub, null);
  // Setup opened in a club (Score live) stays in it when Home or History
  // drops the query, as picking the club on setup does.
  useEffect(() => {
    if (club) writeStorage(prefKeys.lastClub, club);
  }, [club]);
  const clubId =
    club ?? (!rematch && typeof lastClub === 'string' ? lastClub : undefined);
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
