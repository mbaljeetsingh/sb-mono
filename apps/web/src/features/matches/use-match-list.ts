import { type HistoryScope, mergeHistory } from '@sb/sync';
import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { myMembershipsQuery } from '@/data/club-members';
import { useDynamicUrls } from '@/data/dynamic-urls';
import {
  deviceMatchesQuery,
  matchSummariesQuery,
  ownMatchesQuery,
  queuedMatchesQuery,
  useLiveMatchSummaries,
} from '@/data/matches';
import { isOfflineUnloaded } from '@/data/query-client';
import { queryKeys } from '@/data/query-keys';
import type { MatchSummary } from '@sb/engine';
import { useAuthStore } from '@/stores/auth';

/**
 * Everything the history screen shows: the matches scored on this device
 * and, when signed in, the account's and its clubs' (paged), each once, most recently
 * played first, as on the phone; their summaries; and which permanent OBS
 * URL (if any) has each match on air. Re-sources on sign-in and sign-out
 * through the user id in the query key. Matches started offline that still
 * wait on this device lead the list, with the score this device holds.
 */
export function useMatchList(scope: HistoryScope = 'all') {
  const queryClient = useQueryClient();
  const isAuthReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const device = useQuery({ ...deviceMatchesQuery(), enabled: isAuthReady });
  // The clubs the account is a member of: every match of one it's an admin
  // of is its history too, and in the others, the ones its name played in. Waited for, so the list doesn't load once without them and again
  // with; offline with no copy, the list goes on (and waits as well).
  const memberships = useQuery({
    ...myMembershipsQuery(userId ?? ''),
    enabled: isAuthReady && userId !== null,
  });
  const historyClubs = useMemo(
    () =>
      (memberships.data ?? []).map((club) => ({
        clubId: club.clubId,
        playerId: club.role === 'admin' ? null : club.playerId,
      })),
    [memberships.data]
  );
  const hasMemberships =
    !memberships.isPending || isOfflineUnloaded(memberships);
  const owned = useInfiniteQuery({
    ...ownMatchesQuery(userId ?? '', scope, historyClubs),
    enabled: isAuthReady && userId !== null && hasMemberships,
  });
  const ownedPages = userId ? owned.data?.pages : undefined;
  const hasNextPage = userId !== null && owned.hasNextPage;
  // The server lists none of these: each waits here for a connection.
  const queued = useQuery(queuedMatchesQuery());
  const queuedMatches = useMemo(
    () =>
      (queued.data ?? []).filter(
        ({ row }) => scope === 'all' || (scope === 'clubs') === !!row.club_id
      ),
    [queued.data, scope]
  );

  // Each match once: offset paging over a list ordered by updated_at can
  // show a match scored while the list is open on two pages.
  // This device's unowned matches are never in a club.
  const deviceRows = scope === 'clubs' ? undefined : device.data;
  // A queued match was started after anything the server has, so those
  // lead. One the server lists by now is shown as the server has it.
  const { rows, queuedIds } = useMemo(() => {
    const listed = mergeHistory(
      deviceRows ?? [],
      ownedPages ?? [],
      hasNextPage
    );
    const listedIds = new Set(listed.map((row) => row.id));
    const waiting = queuedMatches
      .map(({ row }) => row)
      .filter((row) => !listedIds.has(row.id));
    return {
      rows: [...waiting, ...listed],
      queuedIds: new Set(waiting.map((row) => row.id)),
    };
  }, [deviceRows, ownedPages, hasNextPage, queuedMatches]);

  const batches = [deviceRows ?? [], ...(ownedPages ?? [])].filter(
    (batch) => batch.length > 0
  );
  const summaries = useQueries({
    queries: batches.map((batch) => matchSummariesQuery(batch)),
    combine: (results) => {
      // A queued match's score is this device's, until the server has one.
      const merged = new Map<string, MatchSummary>(
        queuedMatches.map(({ row, summary }) => [row.id, summary])
      );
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
    /** The listed matches that still wait on this device. */
    queuedIds,
    summaries,
    onAirName,
    hasSeveralStreams: urls.length > 1,
    // Signed in, the account's rows lead: this device's join when they come,
    // and a device store that can't be read (storage blocked) only drops
    // them, never the account's list.
    isLoading:
      !isAuthReady || (userId !== null ? owned.isPending : device.isPending),
    /** Nothing loaded and no connection to load it with: the list can't
     *  come until the device is back online. */
    isOffline:
      isAuthReady && isOfflineUnloaded(userId !== null ? owned : device),
    error: userId !== null ? owned.error : device.error,
    hasNextPage,
    isFetchingNextPage: owned.isFetchingNextPage,
    fetchNextPage: () => {
      if (hasNextPage && !owned.isFetchingNextPage) void owned.fetchNextPage();
    },
    /** Pull to refresh: re-reads this device's list, the account's pages
     *  and the summaries; settles when they're in. */
    refresh: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.matches.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.device.queuedMatches(),
        }),
      ]),
  };
}
