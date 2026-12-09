import { matchStartEvent } from '@sb/engine';
import { takeOpeningServe } from '@sb/sync';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useEffect, useRef } from 'react';

/**
 * The scorer's view of a match: the row (access, names, active scorer) and
 * the reduced log, written through the co-scorer token when the app holds
 * one. Also owns the two writes the court makes on its own: seeding
 * match.start on a fresh match and mirroring "match over" into `ended_at`.
 * The co-scorer token (`?wt=`) comes from the app: the web keeps it per tab.
 */
export function useControlMatch(
  matchId: string,
  presentedToken: string | null
) {
  const row = useMatchRow(matchId, { presentedToken });
  const match = useMatchState(matchId, { writeToken: row.access.writeToken });
  const { loaded, events, append, state } = match;
  const { access, scorer, isEnded, setEnded, status } = row;
  const isDoubles = row.meta.isDoubles;

  // `loaded` waits for the first reconcile, so a co-scorer opening a live
  // match never mistakes "not fetched yet" for empty.
  const seeded = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded || events.length > 0 || seeded.current === matchId) return;
    // A missing or unreadable row resolves as anonymous-open; never seed it.
    if (status !== 'ready' || !access.canScore || !scorer.isActive) return;
    seeded.current = matchId;
    // Setup's Switch server, when this device just created the match.
    append(matchStartEvent(takeOpeningServe(matchId), isDoubles));
  }, [
    loaded,
    status,
    events.length,
    matchId,
    access.canScore,
    scorer.isActive,
    append,
    isDoubles,
  ]);

  // Token RPCs refuse co-scorer writes once ended_at is set, and a correction
  // that un-finishes the match must reopen them. Once per transition, so a
  // failed write offline doesn't loop.
  const isOver = state.matchOver;
  const synced = useRef<boolean | null>(null);
  useEffect(() => {
    if (!loaded || status !== 'ready' || !access.canEditMatch) return;
    if (synced.current === isOver) return;
    synced.current = isOver;
    if (isOver === isEnded) return;
    setEnded(isOver).catch((error: unknown) =>
      console.warn('[control] could not sync ended_at', error)
    );
  }, [loaded, status, access.canEditMatch, isOver, isEnded, setEnded]);

  return { row, match };
}

export type ControlMatch = ReturnType<typeof useControlMatch>;
