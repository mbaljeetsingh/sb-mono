import type { MatchSummary } from '@sb/engine';
import { sportIdFromPreset } from '@sb/sync';
import { useNow } from '@sb/app';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  type ClubMatch,
  clubMatchesQuery,
  clubQueuedMatchesQuery,
  useClubMatchesLive,
} from '@/data/clubs';
import { matchSummariesQuery, useLiveMatchSummaries } from '@/data/matches';
import { isOfflineUnloaded } from '@/data/query-client';
import { type ClubResult, isLeftOnCourt } from '@/lib/club-table';

const NO_MATCHES: ClubMatch[] = [];

/** Matches per summaries query. */
const BATCH = 40;

/** The rows in fixed batches by id. Ids grow with time, so a new match
 *  lands in the last batch: only that batch is fetched again, not every
 *  match's log. */
const batchesOf = (rows: readonly ClubMatch[]): ClubMatch[][] => {
  const sorted = [...rows].sort((a, b) => a.id.localeCompare(b.id));
  const batches: ClubMatch[][] = [];
  for (let i = 0; i < sorted.length; i += BATCH) {
    batches.push(sorted.slice(i, i + BATCH));
  }
  return batches;
};

const finishedAt = (match: ClubMatch) => match.ended_at ?? match.updated_at;

/**
 * A club's matches, kept live: what's on court now (a point updates its
 * score), the finished results newest first, and every finished game as the
 * table reads them, a match on court or stopped early included. A match
 * left on court (set up over 12 hours ago) counts as stopped at its score.
 */
// Outside the hook, so the merged map only changes when a batch does.
function mergeBatches(
  results: readonly {
    data?: Map<string, MatchSummary>;
    dataUpdatedAt: number;
    error: Error | null;
    isPending: boolean;
    fetchStatus: 'fetching' | 'paused' | 'idle';
  }[]
) {
  const data = new Map<string, MatchSummary>();
  for (const result of results)
    for (const [id, summary] of result.data ?? []) data.set(id, summary);
  return {
    data,
    updatedAt: Math.max(0, ...results.map((result) => result.dataUpdatedAt)),
    error: results.find((result) => result.error)?.error ?? null,
    isPending: results.some((result) => result.isPending),
    isOffline: results.some(isOfflineUnloaded),
  };
}

export function useClubMatches(clubId: string) {
  const query = useQuery(clubMatchesQuery(clubId));
  useClubMatchesLive(clubId);
  const serverRows = query.data ?? NO_MATCHES;
  // Started or typed in without a connection: on this device only, until
  // the server has them. They lead the list, scored from the device's log.
  const queued = useQuery(clubQueuedMatchesQuery(clubId)).data;
  const waiting = useMemo(() => {
    const onServer = new Set(serverRows.map((row) => row.id));
    return (queued ?? []).filter(({ match }) => !onServer.has(match.id));
  }, [queued, serverRows]);
  const rows = useMemo(
    () =>
      waiting.length
        ? [...waiting.map(({ match }) => match), ...serverRows]
        : serverRows,
    [waiting, serverRows]
  );
  const batches = useMemo(() => batchesOf(serverRows), [serverRows]);
  const summaries = useQueries({
    queries: batches.map(matchSummariesQuery),
    combine: mergeBatches,
  });
  // A batch whose match starts or ends is a new query with no data yet
  // (useQueries keeps no previous data): show the last full set meanwhile,
  // not a spinner.
  const [kept, setKept] = useState({
    at: 0,
    byId: new Map<string, MatchSummary>(),
  });
  if (!summaries.isPending && summaries.updatedAt !== kept.at) {
    setKept({ at: summaries.updatedAt, byId: summaries.data });
  }
  const isBatchLoading = summaries.isPending;
  const shown = useMemo(() => {
    const loaded = isBatchLoading
      ? new Map([...kept.byId, ...summaries.data])
      : summaries.data;
    if (!waiting.length) return loaded;
    return new Map([
      ...loaded,
      ...waiting.map(({ match, summary }) => [match.id, summary] as const),
    ]);
  }, [isBatchLoading, kept.byId, summaries.data, waiting]);
  useLiveMatchSummaries(serverRows);
  const now = useNow(60_000);

  const derived = useMemo(() => {
    const byId = shown;
    const today = new Date(now);
    const isDone = (row: ClubMatch) => {
      const status = byId.get(row.id)?.status;
      return (
        status === 'final' ||
        (status === 'live' && isLeftOnCourt(row.created_at, today))
      );
    };
    const live = rows.filter(
      (row) =>
        !row.ended_at && byId.get(row.id)?.status === 'live' && !isDone(row)
    );
    const finished = rows
      .filter(isDone)
      .sort((a, b) => finishedAt(b).localeCompare(finishedAt(a)));
    const results: ClubResult[] = rows.flatMap((row) => {
      const summary = byId.get(row.id);
      const gamesWon = summary?.gamesWon;
      if (!summary || !gamesWon || gamesWon.a + gamesWon.b === 0) return [];
      return [
        {
          sport: sportIdFromPreset(row.sport_preset),
          isDoubles: row.is_doubles,
          slots: row.slots,
          gamesWon,
          games: summary.games,
          endedAt: finishedAt(row),
        },
      ];
    });
    return { byId, live, finished, results };
  }, [rows, shown, now]);

  return {
    ...derived,
    /** Every listed match, for who played most recently. */
    rows,
    // A failed score load would otherwise read as a club with no results.
    error: query.error ?? summaries.error,
    isLoading:
      query.isPending ||
      (serverRows.length > 0 && summaries.isPending && kept.at === 0),
    /** The results aren't on this device and there's no connection to
     *  load them with: they can't come until it's back online. */
    isOffline:
      isOfflineUnloaded(query) ||
      (serverRows.length > 0 && summaries.isOffline && kept.at === 0),
  };
}
