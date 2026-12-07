import { queryOptions } from '@tanstack/react-query';
import type { MatchSummary } from '@/lib/match-summary';
import { fetchMatchSummaries, readMatchConfig } from './match-summaries';
import { queryKeys } from './query-keys';
import { type Tables, supabase } from './supabase';

export type BindableMatch = Pick<
  Tables<'matches'>,
  'id' | 'team_name_a' | 'team_name_b' | 'overlay_theme_id'
> & { summary: MatchSummary | null };

const COLUMNS =
  'id, sport_preset, config, is_doubles, ended_at, team_name_a, team_name_b, overlay_theme_id';

// Owner-scoped: a dynamic URL needs an account, so only owned matches bind.
async function fetchBindableMatches(ownerId: string): Promise<BindableMatch[]> {
  const { data, error } = await supabase
    .from('matches')
    .select(COLUMNS)
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  const summaries = await fetchMatchSummaries(
    data.map((row) => ({ ...row, config: readMatchConfig(row.config) }))
  );
  return data.map((row) => ({
    id: row.id,
    team_name_a: row.team_name_a,
    team_name_b: row.team_name_b,
    overlay_theme_id: row.overlay_theme_id,
    summary: summaries.get(row.id) ?? null,
  }));
}

/** The owner's ten most recent matches, with scorelines. A snapshot. */
export const bindableMatchesQuery = (ownerId: string) =>
  queryOptions({
    queryKey: queryKeys.dynamicUrls.bindable(ownerId),
    queryFn: () => fetchBindableMatches(ownerId),
  });
