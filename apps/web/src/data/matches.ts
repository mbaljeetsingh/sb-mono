import { getPreset } from '@sb/engine';
import {
  infiniteQueryOptions,
  queryOptions,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';
import { ulid } from 'ulid';
import type { MatchSummary } from '@/lib/match-summary';
import { fetchMatchSummaries, readMatchConfig } from './match-summaries';
import { queryKeys } from './query-keys';
import { type Tables, supabase } from './supabase';
import { syncClient } from './sync';

// The /matches list: owned matches when signed in, this device's anonymous
// ones when not. Rows come first; summaries (status + scoreline) per page.

export type MatchListRow = Pick<
  Tables<'matches'>,
  | 'id'
  | 'sport_preset'
  | 'is_doubles'
  | 'team_name_a'
  | 'team_name_b'
  | 'event_name'
  | 'court_label'
  | 'updated_at'
  | 'ended_at'
> & { gamesToWin: number; config: { gamesToWin?: number } | null };

export const MATCH_PAGE_SIZE = 20;
// Supabase Realtime caps an `in` filter at 100 values. Live matches are the
// most recently updated, so they sit at the top of the list anyway.
const REALTIME_IN_LIMIT = 100;
const COLUMNS =
  'id, sport_preset, config, is_doubles, team_name_a, team_name_b, event_name, court_label, updated_at, ended_at';

async function fetchMatchPage(
  userId: string | null,
  offset: number
): Promise<MatchListRow[]> {
  let query = supabase
    .from('matches')
    .select(COLUMNS)
    .order('updated_at', { ascending: false });
  if (userId) {
    query = query
      .eq('owner_id', userId)
      .range(offset, offset + MATCH_PAGE_SIZE - 1);
  } else {
    // Still unowned only: a co-scorer's match, or one claimed since, isn't
    // this device's to list.
    const ids = await syncClient.listScoredMatchIds();
    if (!ids.length) return [];
    query = query.in('id', ids).is('owner_id', null);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data.map(({ config: raw, ...row }) => {
    const config = readMatchConfig(raw);
    const gamesToWin =
      config?.gamesToWin ?? getPreset(row.sport_preset).config.gamesToWin;
    return { ...row, config, gamesToWin };
  });
}

/** Paged when signed in; the device list is small and comes in one page. */
export const matchListQuery = (userId: string | null) =>
  infiniteQueryOptions({
    queryKey: queryKeys.matches.list(userId),
    queryFn: ({ pageParam }) => fetchMatchPage(userId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      userId && lastPage.length === MATCH_PAGE_SIZE
        ? pages.length * MATCH_PAGE_SIZE
        : undefined,
  });

export const matchSummariesQuery = (rows: readonly MatchListRow[]) =>
  queryOptions({
    queryKey: queryKeys.matches.summaries(rows.map((row) => row.id)),
    queryFn: () => fetchMatchSummaries(rows),
  });

/**
 * Keep listed summaries live: a new point re-summarizes just its match.
 * Undo (an events DELETE) isn't followed: Realtime can't filter DELETEs by
 * match, and the next refetch picks it up.
 */
export function useLiveMatchSummaries(rows: readonly MatchListRow[]) {
  const queryClient = useQueryClient();
  const ids = rows
    .slice(0, REALTIME_IN_LIMIT)
    .map((row) => row.id)
    .join(',');

  const refresh = useEffectEvent(async (matchId: string) => {
    const row = rows.find((candidate) => candidate.id === matchId);
    if (!row) return;
    const summary = (await fetchMatchSummaries([row])).get(matchId);
    if (!summary) return;
    queryClient.setQueriesData<Map<string, MatchSummary>>(
      {
        queryKey: [...queryKeys.matches.all, 'summaries'],
        predicate: (query) => query.queryKey.includes(matchId),
      },
      (current) => current && new Map(current).set(matchId, summary)
    );
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: an effect event is never a dependency; biome 1.9 predates useEffectEvent.
  useEffect(() => {
    if (!ids) return;
    const channel = supabase
      .channel(`match-list:${ulid()}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'events',
          filter: `match_id=in.(${ids})`,
        },
        (payload) => {
          const matchId: unknown = payload.new.match_id;
          if (typeof matchId !== 'string') return;
          refresh(matchId).catch((error: unknown) =>
            console.warn('[matches] live summary', error)
          );
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ids]);
}
