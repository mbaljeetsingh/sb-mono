import { fetchRematchSource, type RematchSource } from '@sb/sync';
import { queryOptions } from '@tanstack/react-query';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';
import { syncClient } from './sync';

// Setup creates `matches` rows (through @sb/sync's createMatch, which keeps
// the owner key); every other surface edits through @sb/sync.

/**
 * The match a rematch starts from: the server's row when it can be had,
 * else the one this device holds (a match scored here, or started offline
 * and not sent yet). So Rematch, and a club's Next game, keep the names, the
 * format and the club without a connection.
 */
async function loadRematchSource(
  matchId: string
): Promise<RematchSource | null> {
  const held = () =>
    syncClient.readLocalRow(matchId).catch((error: unknown) => {
      console.warn('[new-match] reading the saved match failed', error);
      return null;
    });
  if (!syncClient.connectivity.isOnline()) return held();
  try {
    return (await fetchRematchSource(supabase, matchId)) ?? (await held());
  } catch (error: unknown) {
    const row = await held();
    if (row) return row;
    throw error;
  }
}

/** The settings of a match to replay as a new one (`/?rematch=`). */
export const rematchSourceQuery = (matchId: string) =>
  queryOptions({
    queryKey: queryKeys.newMatch.rematch(matchId),
    queryFn: () => loadRematchSource(matchId),
    // Seeds the form once; a refetch must not reset what's been typed since.
    staleTime: Number.POSITIVE_INFINITY,
    // The device's copy answers offline.
    networkMode: 'always',
  });
