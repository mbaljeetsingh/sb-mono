import { getPreset, summarizeMatch } from '@sb/engine';
import {
  fetchDeviceMatches,
  fetchOwnMatchPage,
  type HistoryClub,
  type HistoryScope,
  MATCH_PAGE_SIZE,
  type MatchListRow as SharedRow,
} from '@sb/sync';
import {
  infiniteQueryOptions,
  queryOptions,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';
import { ulid } from 'ulid';
import type { MatchSummary } from '@sb/engine';
import { fetchMatchSummaries, readMatchConfig } from './match-summaries';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';
import { syncClient } from './sync';

// The history list (@sb/sync's rules, as on the phone): the account's
// matches when signed in and this device's unowned ones, merged. Rows come
// first; summaries (status + scoreline) per batch.

export type MatchListRow = Omit<SharedRow, 'config'> & {
  gamesToWin: number;
  config: { gamesToWin?: number } | null;
};

// Supabase Realtime caps an `in` filter at 100 values. Live matches are the
// most recently updated, so they sit at the top of the list anyway.
const REALTIME_IN_LIMIT = 100;

export const toListRow = ({ config: raw, ...row }: SharedRow): MatchListRow => {
  const config = readMatchConfig(raw);
  const gamesToWin =
    config?.gamesToWin ?? getPreset(row.sport_preset).config.gamesToWin;
  return { ...row, config, gamesToWin };
};

/** The still-unowned matches scored on this device, in one go: it's small. */
export const deviceMatchesQuery = () =>
  queryOptions({
    queryKey: queryKeys.matches.device(),
    queryFn: async () =>
      (
        await fetchDeviceMatches(
          supabase,
          await syncClient.listScoredMatchIds()
        )
      ).map(toListRow),
  });

/** A match started offline that the server doesn't have yet: its row and
 *  its score, both from this device. */
export type QueuedMatch = { row: MatchListRow; summary: MatchSummary };

/** The matches started offline that still wait on this device, latest
 *  first. History and the Continue link read the server, which has none of
 *  them: without this a scorer who leaves such a court can't find it again. */
export const queuedMatchesQuery = () =>
  queryOptions({
    queryKey: queryKeys.device.queuedMatches(),
    queryFn: async (): Promise<QueuedMatch[]> => {
      const rows = await syncClient.listQueuedMatches();
      return Promise.all(
        rows.map(async (queued) => {
          const row = toListRow(queued);
          const events = await syncClient.readLocalEvents(queued.id);
          return { row, summary: summarizeMatch(row, events) };
        })
      );
    },
    // Reads IndexedDB only: it answers offline too.
    networkMode: 'always',
    staleTime: 0,
  });

/** The signed-in account's matches, paged, with its matches in the clubs
 *  it belongs to (those are owned by the club's owner): every one in a
 *  club it runs, the ones its name played in elsewhere. */
export const ownMatchesQuery = (
  userId: string,
  scope: HistoryScope = 'all',
  clubs: readonly HistoryClub[] = []
) => {
  const sorted = [...clubs].sort((x, y) => x.clubId.localeCompare(y.clubId));
  const clubKey = sorted
    .map((c) => `${c.clubId}:${c.playerId ?? '*'}`)
    .join(',');
  return infiniteQueryOptions({
    queryKey: queryKeys.matches.owned(userId, scope, clubKey),
    queryFn: async ({ pageParam }) =>
      (await fetchOwnMatchPage(supabase, userId, pageParam, scope, sorted)).map(
        toListRow
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === MATCH_PAGE_SIZE
        ? pages.length * MATCH_PAGE_SIZE
        : undefined,
  });
};

export const matchSummariesQuery = (rows: readonly MatchListRow[]) => {
  // In id order, so a list re-sorted by a new point doesn't fetch every log
  // again; with which ended, so a result's end (a typed one's last write)
  // isn't left on the summary read before it.
  const sorted = [...rows].sort((a, b) => a.id.localeCompare(b.id));
  return queryOptions({
    queryKey: queryKeys.matches.summaries(
      sorted.map((row) => row.id),
      sorted.map((row) => (row.ended_at ? '1' : '0')).join('')
    ),
    queryFn: () => fetchMatchSummaries(rows),
  });
};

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
