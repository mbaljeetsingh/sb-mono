import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import { addClubPlayer, type Club } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { activePlayers, cleanPlayerName } from '@/lib/club-players';
import { errorMessage } from '@/lib/errors';

const fold = (name: string) => cleanPlayerName(name).toLowerCase();

/** A name typed in a club's name picker joins the club at once, so it is on
 *  the list for the next box and the next match. No club, no-op. */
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
        toast.error(errorMessage(error, `Couldn't add ${clean} to the club`));
      });
  };
}
