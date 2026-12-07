import { supabase } from './supabase';

/**
 * Ids of the matches THIS device scored (it authored at least one event).
 * Passive viewers (venue TV, overlay) never count, so they don't leak into
 * /matches or the landing card.
 *
 * TODO(@sb/sync): return the event store's scored match ids
 * (apps/app: listScoredMatchIds in layers/app-base/lib/eventStore.ts). Until
 * then a signed-out device has no local matches and nothing is claimed.
 */
export async function listScoredMatchIds(): Promise<string[]> {
  return [];
}

/**
 * Give the just-signed-in user the anonymous matches this device scored. Only
 * rows still unowned are touched (RLS filters the rest), so it is safe to run
 * on every sign-in. Returns how many were claimed.
 */
export async function claimAnonymousMatches(userId: string): Promise<number> {
  const ids = await listScoredMatchIds();
  if (!ids.length) return 0;
  const { data, error } = await supabase
    .from('matches')
    .update({ owner_id: userId })
    .in('id', ids)
    .is('owner_id', null)
    .select('id');
  if (error) {
    console.warn('[claimAnonymousMatches] failed', error);
    return 0;
  }
  return data.length;
}
