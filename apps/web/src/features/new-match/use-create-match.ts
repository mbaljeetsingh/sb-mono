import { handOpeningServe, LAST_FORMAT_KEY, toStoredFormat } from '@sb/sync';
import { toast } from '@/components/ui/toast';
import { type Club, clubColumns, clubSlotsFor } from '@/data/clubs';
import { autoBindOnCreate } from '@/data/dynamic-urls';
import { queryKeys } from '@/data/query-keys';
import { claimMatchHere } from '@/data/scored-here';
import { writeStorage } from '@/hooks/use-local-storage';
import { useAuthStore } from '@/stores/auth';
import { prefKeys } from '@sb/app';
import { useSyncClient } from '@sb/sync/react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ulid } from 'ulid';
import {
  type NewMatchValues,
  enteredNames,
  toMatchInsert,
} from './new-match-form';

/** Insert the match row, then make it this device's and open its court. In
 *  a club, the names are the club's players (a new one joins the list). */
export function useCreateMatch(
  remember: (names: string[]) => void,
  club: Club | null = null
) {
  const syncClient = useSyncClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const ownerId = useAuthStore((state) => state.user?.id ?? null);

  return async (values: NewMatchValues) => {
    const id = ulid();
    try {
      // Keeps the owner key on this device: it alone scores an anonymous match.
      const row = toMatchInsert(id, values, ownerId);
      if (club) {
        const { slots } = await clubSlotsFor(
          club,
          row.is_doubles ?? values.isDoubles,
          values.players
        );
        // "Raj" and "raj" are one player: the table would credit him with
        // both sides' games.
        const ids = Object.values(slots).filter(Boolean);
        if (new Set(ids).size < ids.length) {
          toast.error('Each player can only play once.');
          return;
        }
        Object.assign(row, clubColumns(club.id, slots));
      }
      await syncClient.createMatch(row);
    } catch (error: unknown) {
      // No row means nothing could sync: stay here and let them retry.
      console.warn('[new-match] insert failed', error);
      toast.error(
        "Couldn't create match. Check your connection and try again."
      );
      return;
    }
    writeStorage(LAST_FORMAT_KEY, toStoredFormat(values));
    writeStorage(prefKeys.lastClub, club?.id ?? null);
    // After the insert, so a failed create can't seed the suggestions. A
    // club's names live on the club, not in this device's list.
    if (club)
      void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
    else remember(enteredNames(values));
    // Before navigating: /m/$id gives the court to the device that created
    // the match, and lists it in history before the first point.
    await claimMatchHere(syncClient, id);
    // Puts a never-used OBS URL on this match. Not awaited: nothing here
    // depends on it.
    if (ownerId) {
      autoBindOnCreate(ownerId, id).catch((error: unknown) =>
        console.warn('[new-match] auto-bind failed', error)
      );
    }
    // The court's first event serves from the side picked on setup.
    handOpeningServe(id, values.firstServer);
    await navigate({ to: '/m/$id', params: { id } });
  };
}
