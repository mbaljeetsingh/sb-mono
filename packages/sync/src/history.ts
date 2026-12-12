/**
 * The history list, the same on the web and the phone: the account's
 * matches when signed in (paged) and the still-unowned matches scored on
 * this device, each once, most recently played first.
 */
import type { Database } from '@sb/shared';
import type { SyncSupabaseClient } from './remote/client';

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
  | 'club_id'
>;

/** Page size for the account's list. */
export const MATCH_PAGE_SIZE = 20;

export const LIST_COLUMNS =
  'id, sport_preset, config, team_name_a, team_name_b, is_doubles, event_name, court_label, updated_at, ended_at, owner_id, club_id';

/** Rows for the given ids (the matches scored on this device), most recently
 *  played first. Still unowned only: a co-scorer's match, or one claimed
 *  since, belongs to its account's list. */
export const fetchDeviceMatches = async (
  client: SyncSupabaseClient,
  ids: readonly string[]
): Promise<MatchListRow[]> => {
  if (!ids.length) return [];
  const { data, error } = await client
    .from('matches')
    .select(LIST_COLUMNS)
    .in('id', [...ids])
    .is('owner_id', null)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};

/** Which of the account's matches History lists. */
export type HistoryScope = 'all' | 'clubs' | 'personal';

/** One page of the signed-in account's matches, most recently played first:
 *  all of them, only club matches, or only those in no club. */
export const fetchOwnMatchPage = async (
  client: SyncSupabaseClient,
  ownerId: string,
  offset: number,
  scope: HistoryScope = 'all'
): Promise<MatchListRow[]> => {
  let query = client
    .from('matches')
    .select(LIST_COLUMNS)
    .eq('owner_id', ownerId);
  if (scope === 'clubs') query = query.not('club_id', 'is', null);
  if (scope === 'personal') query = query.is('club_id', null);
  const { data, error } = await query
    .order('updated_at', { ascending: false })
    .range(offset, offset + MATCH_PAGE_SIZE - 1);
  if (error) throw error;
  return data ?? [];
};

type Dated = { id: string; updated_at: string };

/** Both lists as one, most recently played first, each match once. */
export const mergeMatchLists = <R extends Dated>(...lists: R[][]): R[] => {
  const byId = new Map<string, R>();
  for (const row of lists.flat()) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at)
  );
};

/**
 * The history list: this device's matches and the account's pages loaded so
 * far. While more pages are to come, a device match older than the last
 * loaded one waits for them, so it doesn't sit at the bottom and then jump.
 */
export const mergeHistory = <R extends Dated>(
  device: R[],
  ownedPages: R[][],
  hasMoreOwned: boolean
): R[] => {
  const owned = ownedPages.flat();
  const oldest = owned.at(-1)?.updated_at;
  const shown =
    hasMoreOwned && oldest
      ? device.filter((row) => row.updated_at.localeCompare(oldest) >= 0)
      : device;
  return mergeMatchLists(shown, owned);
};
