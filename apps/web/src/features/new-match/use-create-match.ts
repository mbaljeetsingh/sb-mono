import {
  type CreateOutcome,
  handOpeningServe,
  LAST_FORMAT_KEY,
  toStoredFormat,
} from '@sb/sync';
import { toast } from '@/components/ui/toast';
import { type Club, clubColumns, clubSlotsFor } from '@/data/clubs';
import { cleanPlayerName } from '@/lib/club-players';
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

/** A new club player, typed in without a connection. */
class OfflineNewPlayer extends Error {}

const IN_PLAY = {
  doubles: ['a1', 'a2', 'b1', 'b2'],
  singles: ['a1', 'b1'],
} as const;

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
    let outcome: CreateOutcome;
    try {
      // Keeps the owner key on this device: it alone scores an anonymous match.
      let row = toMatchInsert(id, values, ownerId);
      if (club) {
        const isDoubles = row.is_doubles ?? values.isDoubles;
        // "Raj" and "raj " are one player: the table would credit him with
        // both sides' games. Checked before any new name joins the club.
        const names = (isDoubles ? IN_PLAY.doubles : IN_PLAY.singles)
          .map((slot) =>
            cleanPlayerName(values.players[slot]).toLocaleLowerCase()
          )
          .filter(Boolean);
        if (new Set(names).size < names.length) {
          toast.error('Each player can only play once.');
          return;
        }
        // A new name joins the club on the server, so it needs a connection;
        // the club's own players don't.
        const saved = await clubSlotsFor(club, isDoubles, values.players).catch(
          (error: unknown) => {
            if (syncClient.connectivity.isOnline()) throw error;
            throw new OfflineNewPlayer();
          }
        );
        // The club's spelling on the match, as Add result writes it.
        const players = { ...values.players };
        for (const [slot, playerId] of Object.entries(saved.slots)) {
          const name = saved.club.players.find((p) => p.id === playerId)?.name;
          if (name) players[slot as keyof typeof players] = name;
        }
        row = {
          ...toMatchInsert(id, { ...values, players }, ownerId),
          ...clubColumns(club.id, saved.slots),
        };
      }
      // Offline (or no answer in time) the row waits on this device and the
      // court opens anyway; it's sent before any point once back online.
      outcome = await syncClient.createMatch(row, { canQueue: true });
    } catch (error: unknown) {
      // The server refused the match: stay here and say so.
      console.warn('[new-match] insert failed', error);
      toast.error(
        error instanceof OfflineNewPlayer
          ? "New players join the club once you're online. Pick players from the club's list, or connect and try again."
          : "Couldn't create match. Check your connection and try again."
      );
      return;
    }
    if (outcome === 'queued') {
      toast('No connection', {
        description:
          "Score as usual. The match goes online when you're back online.",
      });
    }
    // History and the Continue link have a new match to show: on the server,
    // or waiting on this device.
    void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.device.queuedMatches(),
    });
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
    // depends on it. Not for a queued match, which the server doesn't have.
    if (ownerId && outcome === 'created') {
      autoBindOnCreate(ownerId, id).catch((error: unknown) =>
        console.warn('[new-match] auto-bind failed', error)
      );
    }
    // The court's first event serves from the side picked on setup.
    handOpeningServe(id, values.firstServer);
    await navigate({ to: '/m/$id', params: { id } });
  };
}
