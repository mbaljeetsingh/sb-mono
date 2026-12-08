import { storageKeys, type SyncClient } from '@sb/sync';
import { queryOptions } from '@tanstack/react-query';
import { queryKeys } from './query-keys';

// Which device gets the court on /m/$id: the one that created or scored the
// match. The flag lives in IndexedDB (@sb/sync), so the read is async; ids
// created or claimed in this tab are also kept in memory, so a create whose
// IDB write failed still lands on the court.

const claimedThisSession = new Set<string>();

export const scoredHereQuery = (client: SyncClient, matchId: string) =>
  queryOptions({
    queryKey: queryKeys.device.scoredHere(matchId),
    queryFn: async () => {
      if (claimedThisSession.has(matchId)) return true;
      try {
        return (await client.store.get(storageKeys.scored(matchId))) != null;
      } catch (error: unknown) {
        console.warn('[scored-here] read failed', error);
        return false;
      }
    },
    staleTime: Number.POSITIVE_INFINITY,
  });

/** Make a match this device's, before navigating to it or switching to its
 *  court. Best effort on IDB; the in-memory claim always lands. */
export async function claimMatchHere(client: SyncClient, matchId: string) {
  claimedThisSession.add(matchId);
  await client
    .markCreated(matchId)
    .catch((error: unknown) =>
      console.warn('[scored-here] markCreated failed', error)
    );
}
