/**
 * The history list, the same on the web and the phone: the account's
 * matches when signed in (paged; with its clubs' matches) and the still-unowned matches scored on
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

/** A club the account belongs to, for History: an admin sees every match
 *  in it (`playerId` null); a player, the matches their name played in. */
export type HistoryClub = { clubId: string; playerId: string | null };

const SAFE_ID = /^[\w-]+$/;
const SLOTS = ['a1', 'a2', 'b1', 'b2'] as const;

/** Which matches belong in the account's history, as a PostgREST `or`
 *  filter: the ones it owns; in the clubs it runs, every match; in the
 *  clubs it plays in, those with its name in one of the four places
 *  (`club_players`). Club matches are owned by the club's owner, so a
 *  member would otherwise see none of them. Null when it owns no more than
 *  its own (no memberships). Club and player ids are generated, nothing in
 *  them needs quoting: one that would is dropped. */
export const historyOwnerFilter = (
  ownerId: string,
  clubs: readonly HistoryClub[]
): string | null => {
  const safe = clubs.filter(
    (c) =>
      SAFE_ID.test(c.clubId) &&
      (c.playerId === null || SAFE_ID.test(c.playerId))
  );
  const runs = [
    ...new Set(safe.filter((c) => !c.playerId).map((c) => c.clubId)),
  ].sort();
  const plays = [
    ...new Set(
      safe
        .filter((c) => c.playerId && !runs.includes(c.clubId))
        .map((c) => `${c.clubId} ${c.playerId}`)
    ),
  ].sort();
  if (!runs.length && !plays.length) return null;
  return [
    `owner_id.eq.${ownerId}`,
    runs.length ? `club_id.in.(${runs.join(',')})` : null,
    ...plays.map((key) => {
      const [clubId, playerId] = key.split(' ');
      const named = SLOTS.map((s) => `club_players->>${s}.eq.${playerId}`);
      return `and(club_id.eq.${clubId},or(${named.join(',')}))`;
    }),
  ]
    .filter(Boolean)
    .join(',');
};

/** One page of the signed-in account's matches, most recently played first:
 *  all of them, only club matches, or only those in no club. With `clubs`,
 *  the account's matches in those clubs count too (see historyOwnerFilter). */
export const fetchOwnMatchPage = async (
  client: SyncSupabaseClient,
  ownerId: string,
  offset: number,
  scope: HistoryScope = 'all',
  clubs: readonly HistoryClub[] = []
): Promise<MatchListRow[]> => {
  let query = client.from('matches').select(LIST_COLUMNS);
  // A match in no club is the account's only when it owns it.
  const either =
    scope === 'personal' ? null : historyOwnerFilter(ownerId, clubs);
  query = either ? query.or(either) : query.eq('owner_id', ownerId);
  if (scope === 'clubs') query = query.not('club_id', 'is', null);
  if (scope === 'personal') query = query.is('club_id', null);
  const { data, error } = await query
    .order('updated_at', { ascending: false })
    .order('id')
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
