import { useInfiniteQuery, useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useDynamicUrls } from '@/data/dynamic-urls';
import {
  type MatchListRow,
  matchListQuery,
  matchSummariesQuery,
  useLiveMatchSummaries,
} from '@/data/matches';
import type { MatchSummary } from '@/lib/match-summary';
import { useAuthStore } from '@/stores/auth';

/**
 * Everything the /matches screen shows: rows, their summaries, and which
 * permanent OBS URL (if any) has each match on air. Re-sources on sign-in
 * and sign-out through the user id in the query key.
 */
export function useMatchList() {
  const isAuthReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const list = useInfiniteQuery({
    ...matchListQuery(userId),
    enabled: isAuthReady,
  });
  const pages = list.data?.pages;

  // Offset paging over a list ordered by updated_at: a match scored while
  // the list is open can show up on two pages.
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return (pages ?? []).flat().filter((row: MatchListRow) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
  }, [pages]);

  const summaries = useQueries({
    queries: (pages ?? []).map((page) => matchSummariesQuery(page)),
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
    isLoading: !isAuthReady || list.isPending,
    error: list.error,
    hasNextPage: list.hasNextPage,
    isFetchingNextPage: list.isFetchingNextPage,
    fetchNextPage: () => void list.fetchNextPage(),
  };
}
