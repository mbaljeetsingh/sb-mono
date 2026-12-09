import type { Database } from '@sb/shared';
import type { SyncSupabaseClient } from './remote/client';

// An account's stable OBS links (`dynamic_urls`), each pointing at whichever
// match is on air. Signed-in only; RLS gates every write to the owner. The
// overlay's read side is createDynamicBinding.

export type DynamicUrl = Pick<
  Database['public']['Tables']['dynamic_urls']['Row'],
  'id' | 'name' | 'current_match_id' | 'first_bound_at'
>;

export const DYNAMIC_URL_COLUMNS = 'id, name, current_match_id, first_bound_at';

export async function fetchDynamicUrls(
  supabase: SyncSupabaseClient,
  ownerId: string
): Promise<DynamicUrl[]> {
  const { data, error } = await supabase
    .from('dynamic_urls')
    .select(DYNAMIC_URL_COLUMNS)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

/**
 * Point a URL at a match, or clear it with null. The first real binding
 * stamps `first_bound_at`: that is what lets auto-bind tell "never used" from
 * "deliberately cleared during a break".
 */
export async function bindDynamicUrl(
  supabase: SyncSupabaseClient,
  url: Pick<DynamicUrl, 'id' | 'first_bound_at'>,
  matchId: string | null
): Promise<void> {
  const { error } = await supabase
    .from('dynamic_urls')
    .update({
      current_match_id: matchId,
      ...(matchId && !url.first_bound_at
        ? { first_bound_at: new Date().toISOString() }
        : {}),
    })
    .eq('id', url.id);
  if (error) throw error;
}

/**
 * On match creation: bind the first URL that has never been bound. Only a
 * never-bound one, so clearing the overlay between matches and then
 * preparing the next match never pushes it on air early.
 */
export async function autoBindOnCreate(
  supabase: SyncSupabaseClient,
  ownerId: string,
  matchId: string
): Promise<void> {
  const urls = await fetchDynamicUrls(supabase, ownerId);
  const unused = urls.find((url) => !url.first_bound_at);
  if (unused) await bindDynamicUrl(supabase, unused, matchId);
}
