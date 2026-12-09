import { claimMatchHere, isScoredHere, type SyncClient } from '@sb/sync';
import { queryOptions } from '@tanstack/react-query';
import { queryKeys } from './query-keys';

// Which device gets the court on /m/$id (@sb/sync's isScoredHere), cached
// for the session: only claimMatchHere changes it, and it doesn't touch this
// cache, so a caller sets the query data itself (as match-screen does).

export { claimMatchHere };

export const scoredHereQuery = (client: SyncClient, matchId: string) =>
  queryOptions({
    queryKey: queryKeys.device.scoredHere(matchId),
    queryFn: () => isScoredHere(client, matchId),
    staleTime: Number.POSITIVE_INFINITY,
    // Reads IndexedDB only: answer offline too, or the match page waits on it
    // forever when the scorer reloads without a connection.
    networkMode: 'always',
  });
