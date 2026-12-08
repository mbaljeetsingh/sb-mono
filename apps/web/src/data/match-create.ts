import type { Database } from '@sb/shared';
import { queryOptions } from '@tanstack/react-query';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';

// Setup creates `matches` rows (through @sb/sync's createMatch, which keeps
// the owner key); every other surface edits through @sb/sync.

export type MatchInsert = Database['public']['Tables']['matches']['Insert'];

const REMATCH_COLUMNS =
  'sport_preset, config, is_doubles, players, team_name_a, team_name_b, overlay_theme_id, scoreboard_theme_id, event_name, round, court_label';

async function fetchRematchSource(matchId: string) {
  const { data, error } = await supabase
    .from('matches')
    .select(REMATCH_COLUMNS)
    .eq('id', matchId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type RematchSource = NonNullable<
  Awaited<ReturnType<typeof fetchRematchSource>>
>;

/** The settings of a match to replay as a new one (`/new?rematch=`). */
export const rematchSourceQuery = (matchId: string) =>
  queryOptions({
    queryKey: queryKeys.newMatch.rematch(matchId),
    queryFn: () => fetchRematchSource(matchId),
    // Seeds the form once; a refetch must not reset what's been typed since.
    staleTime: Number.POSITIVE_INFINITY,
  });
