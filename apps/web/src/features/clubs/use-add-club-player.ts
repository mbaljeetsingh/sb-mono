import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import { addClubPlayer, type Club } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { RaisedError } from '@/data/rpc-errors';
import { activePlayers, cleanPlayerName } from '@/lib/club-players';

const fold = (name: string) => cleanPlayerName(name).toLowerCase();

/** A name typed in a club's name picker joins the club at once, so it is on
 *  the list for the next box and the next match. No club, no-op. When the
 *  server can't be reached the name stays in its box and joins with the
 *  match (setup) or when the result is saved (Add result). */
export function useAddClubPlayer(club: Club | null) {
  const queryClient = useQueryClient();
  return (name: string) => {
    const clean = cleanPlayerName(name);
    if (!club || !clean) return;
    const isKnown = activePlayers(club.players).some(
      (player) => fold(player.name) === fold(clean)
    );
    if (isKnown) return;
    addClubPlayer(club, clean)
      .then((saved) => {
        queryClient.setQueryData(queryKeys.clubs.detail(club.id), saved);
        void queryClient.invalidateQueries({
          queryKey: [...queryKeys.clubs.all, 'mine'],
        });
        void queryClient.invalidateQueries({
          queryKey: [...queryKeys.clubs.all, 'run'],
        });
        toast(`${clean} joined ${club.name}`);
      })
      .catch((error: unknown) => {
        if (error instanceof RaisedError) toast.error(error.message);
        else console.warn('[club] adding a player failed', error);
      });
  };
}
