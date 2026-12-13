import { type MatchSummary, summarizeMatch } from '@sb/engine';
import { queryOptions } from '@tanstack/react-query';
import { fetchMatchSummaries, readMatchConfig } from './match-summaries';
import { queryKeys } from './query-keys';
import { type Tables, supabase } from './supabase';
import { syncClient } from './sync';

export type RecentMatch = Pick<
  Tables<'matches'>,
  | 'id'
  | 'sport_preset'
  | 'is_doubles'
  | 'team_name_a'
  | 'team_name_b'
  | 'ended_at'
> & { summary: MatchSummary | null };

const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

const COLUMNS =
  'id, sport_preset, config, is_doubles, team_name_a, team_name_b, ended_at';

/** The latest match started offline that still waits on this device. The
 *  server doesn't have it, and it was started after anything it does have. */
async function queuedRecentMatch(): Promise<RecentMatch | null> {
  const [queued] = await syncClient.listQueuedMatches();
  if (!queued) return null;
  const match = { ...queued, config: readMatchConfig(queued.config) };
  const events = await syncClient.readLocalEvents(queued.id);
  return {
    id: queued.id,
    sport_preset: queued.sport_preset,
    is_doubles: queued.is_doubles,
    team_name_a: queued.team_name_a,
    team_name_b: queued.team_name_b,
    ended_at: queued.ended_at,
    summary: summarizeMatch(match, events),
  };
}

async function fetchRecentMatch(
  userId: string | null
): Promise<RecentMatch | null> {
  const queued = await queuedRecentMatch().catch((error: unknown) => {
    console.warn('[recent] queued matches', error);
    return null;
  });
  if (queued) return queued;
  let query = supabase
    .from('matches')
    .select(COLUMNS)
    .order('updated_at', { ascending: false })
    .limit(1);
  // As in the history list: the account's matches and this device's
  // unowned ones. A device store that can't be read only drops the latter.
  const ids = await syncClient.listScoredMatchIds().catch((error: unknown) => {
    console.warn('[recent] device matches', error);
    return [];
  });
  // The ids go into a PostgREST filter string, so only well-formed ULIDs
  // do: a match id is any text its creator chose, and a device stores the
  // ids of other people's matches it scored through a hand-over link.
  const safeIds = ids.filter((id) => ULID.test(id));
  const deviceFilter = `and(id.in.(${safeIds.join(',')}),owner_id.is.null)`;
  if (userId && safeIds.length) {
    query = query.or(`owner_id.eq.${userId},${deviceFilter}`);
  } else if (userId) {
    query = query.eq('owner_id', userId);
  } else {
    if (!ids.length) return null;
    query = query.in('id', ids).is('owner_id', null);
  }
  const { data: row, error } = await query.maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const { config, ...match } = row;
  const summaries = await fetchMatchSummaries([
    { ...match, config: readMatchConfig(config) },
  ]);
  return { ...match, summary: summaries.get(row.id) ?? null };
}

/**
 * The match a returning scorer most likely wants: the latest of this
 * device's and, when signed in, the account's. A mount-time snapshot, not
 * live.
 */
export const recentMatchQuery = (userId: string | null) =>
  queryOptions({
    queryKey: queryKeys.matches.recent(userId),
    queryFn: () => fetchRecentMatch(userId),
    // Runs offline too, for a match that waits on this device; the read of
    // the server then waits for the connection.
    networkMode: 'offlineFirst',
    // Read again each time setup opens: a snapshot from before the match
    // was scored would call it not started.
    staleTime: 0,
  });
