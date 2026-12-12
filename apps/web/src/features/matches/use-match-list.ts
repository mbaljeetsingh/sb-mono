import { type HistoryScope, mergeHistory } from '@sb/sync';
import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { useDynamicUrls } from '@/data/dynamic-urls';
import {
  deviceMatchesQuery,
  matchSummariesQuery,
  ownMatchesQuery,
  useLiveMatchSummaries,
} from '@/data/matches';
import { queryKeys } from '@/data/query-keys';
import type { MatchSummary } from '@sb/engine';
import { useAuthStore } from '@/stores/auth';

/**
 * Everything the history screen shows: the matches scored on this device
 * and, when signed in, the account's (paged), each once, most recently
 * played first, as on the phone; their summaries; and which permanent OBS
 * URL (if any) has each match on air. Re-sources on sign-in and sign-out
 * through the user id in the query key.
 */
export function useMatchList(scope: HistoryScope = 'all') {
  const queryClient = useQueryClient();
  const isAuthReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const device = useQuery({ ...deviceMatchesQuery(), enabled: isAuthReady });
  const owned = useInfiniteQuery({
    ...ownMatchesQuery(userId ?? '', scope),
    enabled: isAuthReady && userId !== null,
  });
  const ownedPages = userId ? owned.data?.pages : undefined;
  const hasNextPage = userId !== null && owned.hasNextPage;

  // Each match once: offset paging over a list ordered by updated_at can
  // show a match scored while the list is open on two pages.
  // This device's unowned matches are never in a club.
  const deviceRows = scope === 'clubs' ? undefined : device.data;
  const rows = useMemo(
    () => mergeHistory(deviceRows ?? [], ownedPages ?? [], hasNextPage),
    [deviceRows, ownedPages, hasNextPage]
  );

  const batches = [deviceRows ?? [], ...(ownedPages ?? [])].filter(
    (batch) => batch.length > 0
  );
  const summaries = useQueries({
    queries: batches.map((batch) => matchSummariesQuery(batch)),
    combine: (results) => {
      const merged = new Map<string, MatchSummary>();
      for (const result of results)
        for (const [id, summary] of result.data ?? []) merged.set(id, summary);
      return merged;
    },
  });
  useLiveMatchSummaries(rows);

  const { urls } = useDynamicUrls();
  const onAirName = (matchId: string) =>
    urls.find((url) => url.current_match_id === matchId)?.name ?? null;

  return {
    isSignedIn: userId !== null,
    rows,
    summaries,
    onAirName,
    hasSeveralStreams: urls.length > 1,
    // Signed in, the account's rows lead: this device's join when they come,
    // and a device store that can't be read (storage blocked) only drops
    // them, never the account's list.
    isLoading:
      !isAuthReady || (userId !== null ? owned.isPending : device.isPending),
    error: userId !== null ? owned.error : device.error,
    hasNextPage,
    isFetchingNextPage: owned.isFetchingNextPage,
    fetchNextPage: () => {
      if (hasNextPage && !owned.isFetchingNextPage) void owned.fetchNextPage();
    },
    /** Pull to refresh: re-reads this device's list, the account's pages
     *  and the summaries; settles when they're in. */
    refresh: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.matches.all }),
  };
}
