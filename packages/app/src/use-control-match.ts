import { matchStartEvent } from '@sb/engine';
import { takeOpeningServe } from '@sb/sync';
import { useMatchRow, useMatchState, useOnline } from '@sb/sync/react';
import { useEffect, useRef, useState } from 'react';

/** The pause between two tries of the same `ended_at` write. */
const END_RETRY_MS = 10_000;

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
  // that un-finishes the match must reopen them. The write waits for a
  // connection (a match finished offline, its row perhaps still queued) and
  // is sent again while it fails. One try per pause for the same value: a
  // failed write puts `isEnded` back, which would send the next at once.
  const isOver = state.matchOver;
  const isOnline = useOnline();
  const lastTry = useRef<{ isOver: boolean; at: number } | null>(null);
  const [retries, setRetries] = useState(0);
  useEffect(() => {
    if (!loaded || status !== 'ready' || !access.canEditMatch) return;
    if (isOver === isEnded || !isOnline) return;
    const last = lastTry.current;
    const wait =
      last?.isOver === isOver ? last.at + END_RETRY_MS - Date.now() : 0;
    if (wait > 0) {
      const timer = setTimeout(() => setRetries((n) => n + 1), wait);
      return () => clearTimeout(timer);
    }
    lastTry.current = { isOver, at: Date.now() };
    setEnded(isOver).catch((error: unknown) =>
      console.warn('[control] could not sync ended_at', error)
    );
  }, [
    loaded,
    status,
    access.canEditMatch,
    isOver,
    isEnded,
    isOnline,
    retries,
    setEnded,
  ]);

  return { row, match };
}

export type ControlMatch = ReturnType<typeof useControlMatch>;
