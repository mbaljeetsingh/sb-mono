/**
 * The `matches` rows the history list reads. Creating a match, rematches and
 * live data for one match go through @sb/sync.
 */
import type { Database } from '@sb/shared';
import type { SyncSupabaseClient } from '@sb/sync';

export type MatchListRow = Pick<
  Database['public']['Tables']['matches']['Row'],
  | 'id'
  | 'sport_preset'
  | 'config'
  | 'team_name_a'
  | 'team_name_b'
  | 'is_doubles'
  | 'event_name'
  | 'court_label'
  | 'updated_at'
  | 'ended_at'
  | 'owner_id'
>;

const LIST_COLUMNS =
  'id, sport_preset, config, team_name_a, team_name_b, is_doubles, event_name, court_label, updated_at, ended_at, owner_id';

/** Rows for the given ids (the matches scored on this device), most recently
 *  played first. Still unowned only: a co-scorer's match, or one claimed
 *  since, belongs to its account's list. */
export const fetchMatches = async (
  supabase: SyncSupabaseClient,
  ids: readonly string[]
): Promise<MatchListRow[]> => {
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .in('id', [...ids])
    .is('owner_id', null)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};

/** The signed-in account's matches, most recently played first. */
export const fetchOwnMatches = async (
  supabase: SyncSupabaseClient,
  ownerId: string
): Promise<MatchListRow[]> => {
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
};

/** Both lists as one, most recently played first, each match once. */
export const mergeMatchLists = (...lists: MatchListRow[][]): MatchListRow[] => {
  const byId = new Map<string, MatchListRow>();
  for (const row of lists.flat()) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at)
  );
};
