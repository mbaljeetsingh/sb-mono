// Matches this device created or scored, and handing them to an account.

import type { SyncSupabaseClient } from './remote/client';
import { SCORED_PREFIX, idsWithPrefix, storageKeys } from './storage/keys';
import type { KeyValueStore } from './types';

/**
 * Record that this device created the match. Creating is what makes a match
 * yours: without it, a match backed out of before the first point was in
 * neither /matches nor "Continue scoring". Same flag the first append sets.
 */
export const markCreated = (
  store: KeyValueStore,
  matchId: string,
  now = Date.now()
) => store.set(storageKeys.scored(matchId), now);

/** Ids of matches this device created or scored at least once. Passive
 *  viewers (venue TV, scoreboard, overlay) never appear here. */
export const listScoredMatchIds = async (
  store: KeyValueStore
): Promise<string[]> => idsWithPrefix(await store.keys(), SCORED_PREFIX);

/**
 * On sign-in, give the user every anonymous match this device scored. Only
 * rows still `owner_id IS NULL` change (RLS filters the rest), so it's
 * idempotent across repeated SIGNED_IN events. Returns how many were claimed.
 */
export const claimAnonymousMatches = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore,
  uid: string
): Promise<number> => {
  const ids = await listScoredMatchIds(store);
  if (!ids.length) return 0;
  const { data, error } = await supabase
    .from('matches')
    .update({ owner_id: uid })
    .in('id', ids)
    .is('owner_id', null)
    .select('id');
  if (error) {
    console.warn('[sync] claiming anonymous matches failed', error);
    return 0;
  }
  return data?.length ?? 0;
};

/** Drop everything this package stored on the device for a match. */
export const clearLocalMatch = async (
  store: KeyValueStore,
  matchId: string
) => {
  await Promise.all([
    store.del(storageKeys.events(matchId)),
    store.del(storageKeys.scored(matchId)),
    store.del(storageKeys.tombstones(matchId)),
    store.del(storageKeys.confirmed(matchId)),
  ]);
};

/**
 * Delete a match: the row in Supabase (events cascade), then this device's
 * copy. Throws the PostgREST error if the row delete fails, leaving local data
 * intact. App-level device prefs (control layout…) are the caller's to clear.
 */
export const deleteMatch = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore,
  matchId: string
) => {
  if (!matchId) throw new Error('matchId required');
  const { error } = await supabase.from('matches').delete().eq('id', matchId);
  if (error) throw error;
  await clearLocalMatch(store, matchId);
};
