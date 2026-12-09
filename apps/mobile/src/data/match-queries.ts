import type { MatchSummary } from '@sb/engine';
import { fetchMatchSummaries, summaryConfig, type SyncClient } from '@sb/sync';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import {
  fetchMatches,
  fetchOwnMatchPage,
  MATCH_PAGE_SIZE,
  type MatchListRow,
} from './matches';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';

// The history list's queries. The fetches and merging rules are in
// matches.ts, free of the Supabase client so they test without a device.

/** The still-unowned matches scored on this device, in one go: it's small. */
export const deviceMatchesQuery = (client: SyncClient) =>
  queryOptions({
    queryKey: queryKeys.matches.device(),
    queryFn: async () =>
      fetchMatches(supabase, await client.listScoredMatchIds()),
  });

/** The account's matches, paged as on the web. */
export const ownMatchesQuery = (ownerId: string) =>
  infiniteQueryOptions({
    queryKey: queryKeys.matches.owned(ownerId),
    queryFn: ({ pageParam }) => fetchOwnMatchPage(supabase, ownerId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === MATCH_PAGE_SIZE
        ? pages.length * MATCH_PAGE_SIZE
        : undefined,
  });

/** Status + scoreline for one batch of rows. */
export const matchSummariesQuery = (rows: readonly MatchListRow[]) =>
  queryOptions({
    queryKey: queryKeys.matches.summaries(rows.map((row) => row.id)),
    queryFn: (): Promise<Map<string, MatchSummary>> =>
      fetchMatchSummaries(
        supabase,
        rows.map((row) => ({
          id: row.id,
          sport_preset: row.sport_preset,
          config: summaryConfig(row.config),
          is_doubles: row.is_doubles,
          ended_at: row.ended_at,
        }))
      ),
  });
