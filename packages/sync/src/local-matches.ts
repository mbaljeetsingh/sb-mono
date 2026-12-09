// Matches this device created or scored, and handing them to an account.

import type { MatchRowInsert, SyncSupabaseClient } from './remote/client';
import { SCORED_PREFIX, idsWithPrefix, storageKeys } from './storage/keys';
import type { KeyValueStore } from './types';
import type { Json } from '@sb/shared';

/**
 * Create the match (create_match: the only way a row is made) and keep the
 * owner key it returns on this device. The row is owned when signed in,
 * anonymous otherwise; the server decides, not `row.owner_id`.
 */
export const createMatch = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore,
  row: MatchRowInsert
) => {
  const { data, error } = await supabase.rpc('create_match', {
    p_match: row as unknown as Json,
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('create_match gave no key');
  await Promise.all([
    store.set(storageKeys.ownerKey(row.id), data),
    markCreated(store, row.id),
  ]);
};

/** This device's owner key for a match, if it created it. */
export const readOwnerKey = async (
  store: KeyValueStore,
  matchId: string
): Promise<string | null> => {
  const key = await store.get(storageKeys.ownerKey(matchId));
  return typeof key === 'string' ? key : null;
};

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
 * On sign-in, give the account every anonymous match this device holds the
 * owner key of. Only rows still `owner_id IS NULL` change, so it's
 * idempotent across repeated SIGNED_IN events. Returns how many were claimed;
 * throws when the server refuses or can't be reached, so the caller can retry.
 */
export const claimAnonymousMatches = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore
): Promise<number> => {
  const ids = await listScoredMatchIds(store);
  const owned = (
    await Promise.all(
      ids.map(async (id) => ({ id, key: await readOwnerKey(store, id) }))
    )
  ).filter((m): m is { id: string; key: string } => m.key !== null);
  if (!owned.length) return 0;
  const { data, error } = await supabase.rpc('claim_matches', {
    p_match_ids: owned.map((m) => m.id),
    p_keys: owned.map((m) => m.key),
  });
  if (error) throw error;
  return data ?? 0;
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
    store.del(storageKeys.ownerKey(matchId)),
    store.del(storageKeys.matchRow(matchId)),
  ]);
};

/**
 * Delete a match (owner only: signed in, or this device's owner key): the
 * row in Supabase (events cascade), then this device's copy. Throws the PostgREST error if the row delete fails, leaving local data
 * intact. App-level device prefs (control layout…) are the caller's to clear.
 */
export const deleteMatch = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore,
  matchId: string
) => {
  if (!matchId) throw new Error('matchId required');
  const { error } = await supabase.rpc('delete_match', {
    p_match_id: matchId,
    p_key: (await readOwnerKey(store, matchId)) ?? undefined,
  });
  if (error) throw error;
  await clearLocalMatch(store, matchId);
};
