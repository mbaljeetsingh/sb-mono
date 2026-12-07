import { queryOptions } from '@tanstack/react-query';
import type { MatchSummary } from '@/lib/match-summary';
import { listScoredMatchIds } from './local-matches';
import { fetchMatchSummaries, readMatchConfig } from './match-summaries';
import { queryKeys } from './query-keys';
import { supabase, type Tables } from './supabase';

export type RecentMatch = Pick<
  Tables<'matches'>,
  | 'id'
  | 'sport_preset'
  | 'is_doubles'
  | 'team_name_a'
  | 'team_name_b'
  | 'ended_at'
> & { summary: MatchSummary | null };

const COLUMNS =
  'id, sport_preset, config, is_doubles, team_name_a, team_name_b, ended_at';

async function fetchRecentMatch(
  userId: string | null
): Promise<RecentMatch | null> {
  let query = supabase
    .from('matches')
    .select(COLUMNS)
    .order('updated_at', { ascending: false })
    .limit(1);
  if (userId) {
    query = query.eq('owner_id', userId);
  } else {
    const ids = await listScoredMatchIds();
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
 * The match a returning scorer most likely wants: owned when signed in,
 * scored on this device when not. A mount-time snapshot, not live.
 */
export const recentMatchQuery = (userId: string | null) =>
  queryOptions({
    queryKey: queryKeys.matches.recent(userId),
    queryFn: () => fetchRecentMatch(userId),
  });
