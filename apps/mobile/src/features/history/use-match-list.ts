import type { MatchSummary } from '@sb/engine';
import { mergeHistory } from '@sb/sync';
import { useSyncClient } from '@sb/sync/react';
import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import {
  deviceMatchesQuery,
  matchSummariesQuery,
  ownMatchesQuery,
} from '@/data/match-queries';
import { queryKeys } from '@/data/query-keys';
import { useAuthStore } from '@/stores/auth';

/**
 * The history list: the matches scored on this device and, when signed in,
 * the account's (paged, as on the web), each once, most recently played
 * first, with their status and scoreline. Re-sources on sign-in or out
 * through the user id in the query key, and reloads on pull and on coming
 * back to the screen (a match deleted from its sheet drops out).
 */
export function useMatchList() {
  const client = useSyncClient();
  const queryClient = useQueryClient();
  const isAuthReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [isRefreshing, setRefreshing] = useState(false);

  const device = useQuery({
    ...deviceMatchesQuery(client),
    enabled: isAuthReady,
  });
  const owned = useInfiniteQuery({
    ...ownMatchesQuery(userId ?? ''),
    enabled: isAuthReady && userId !== null,
  });
  const ownedPages = userId ? owned.data?.pages : undefined;
  const hasNextPage = userId !== null && owned.hasNextPage;

  const rows = useMemo(
    () => mergeHistory(device.data ?? [], ownedPages ?? [], hasNextPage),
    [device.data, ownedPages, hasNextPage]
  );

  const batches = [device.data ?? [], ...(ownedPages ?? [])].filter(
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

  /** Refetch rows and scorelines in the background. */
  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
  }, [queryClient]);

  const hasFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (hasFocused.current) reload();
      hasFocused.current = true;
    }, [reload])
  );

  return {
    isSignedIn: userId !== null,
    // Signed in, the account's rows lead: this device's join when they come,
    // and a device store that can't be read only drops them.
    isLoading:
      !isAuthReady || (userId !== null ? owned.isPending : device.isPending),
    rows,
    summaries,
    error: userId !== null ? owned.error : device.error,
    reload,
    isRefreshing,
    /** Pull to refresh: the spinner stays until rows and scorelines are in. */
    refresh: () => {
      setRefreshing(true);
      queryClient
        .refetchQueries({ queryKey: queryKeys.matches.all, type: 'active' })
        .catch((error: unknown) => console.warn('[history] refresh', error))
        .finally(() => setRefreshing(false));
    },
    hasNextPage,
    isFetchingNextPage: owned.isFetchingNextPage,
    fetchNextPage: () => {
      if (hasNextPage && !owned.isFetchingNextPage)
        owned
          .fetchNextPage()
          .catch((error: unknown) =>
            console.warn('[history] next page', error)
          );
    },
  };
}
