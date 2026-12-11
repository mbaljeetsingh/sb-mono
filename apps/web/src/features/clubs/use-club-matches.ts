import type { MatchSummary } from '@sb/engine';
import { sportIdFromPreset } from '@sb/sync';
import { useNow } from '@sb/app';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  type ClubMatch,
  clubMatchesQuery,
  useClubMatchesLive,
} from '@/data/clubs';
import { matchSummariesQuery, useLiveMatchSummaries } from '@/data/matches';
import { type ClubResult, isLeftOnCourt } from '@/lib/club-table';

const NO_MATCHES: ClubMatch[] = [];

const finishedAt = (match: ClubMatch) => match.ended_at ?? match.updated_at;

/**
 * A club's matches, kept live: what's on court now (a point updates its
 * score), the finished results newest first, and every finished game as the
 * table reads them, a match on court or stopped early included. A match
 * left on court past the day it started counts as stopped at its score.
 */
export function useClubMatches(clubId: string) {
  const query = useQuery(clubMatchesQuery(clubId));
  useClubMatchesLive(clubId);
  const rows = query.data ?? NO_MATCHES;
  // Keyed by the listed ids, so a match starting or ending makes a new
  // query: keep the last summaries showing while it loads.
  const summaries = useQuery({
    ...matchSummariesQuery(rows),
    enabled: rows.length > 0,
    placeholderData: keepPreviousData,
  });
  useLiveMatchSummaries(rows);
  const now = useNow(60_000);

  const derived = useMemo(() => {
    const byId = summaries.data ?? new Map<string, MatchSummary>();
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
          isFinished: isDone(row),
          winner: summary.winner,
          endedAt: finishedAt(row),
        },
      ];
    });
    return { byId, live, finished, results };
  }, [rows, summaries.data, now]);

  return {
    ...derived,
    /** Every listed match, for who played most recently. */
    rows,
    // A failed score load would otherwise read as a club with no results.
    error: query.error ?? summaries.error,
    isLoading: query.isPending || (rows.length > 0 && summaries.isPending),
  };
}
