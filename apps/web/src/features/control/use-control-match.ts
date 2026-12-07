import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { usePresentedToken } from '@/hooks/use-presented-token';
import { matchStartEvent } from './control-derive';

/**
 * The scorer's view of a match: the row (access, names, active scorer) and
 * the reduced event log, written through the co-scorer token when this tab
 * holds one. Also owns the three writes /control makes on its own: seeding
 * match.start on a fresh match, mirroring "match over" into `ended_at`, and
 * leaving a match that is gone.
 */
export function useControlMatch(matchId: string) {
  const presentedToken = usePresentedToken(matchId);
  const row = useMatchRow(matchId, { presentedToken });
  const match = useMatchState(matchId, { writeToken: row.access.writeToken });
  const navigate = useNavigate();
  const { loaded, events, append, state } = match;
  const { access, scorer, isEnded, setEnded, status, deleted } = row;
  const isDoubles = row.meta.isDoubles;

  // `loaded` waits for the first reconcile, so a co-scorer opening a live
  // match never mistakes "not fetched yet" for empty. The ref stops
  // StrictMode's second effect run from seeding twice.
  const seeded = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded || events.length > 0 || seeded.current === matchId) return;
    if (!access.canScore || !scorer.isActive) return;
    seeded.current = matchId;
    append(matchStartEvent('A', isDoubles));
  }, [
    loaded,
    events.length,
    matchId,
    access.canScore,
    scorer.isActive,
    append,
    isDoubles,
  ]);

  // Token RPCs refuse co-scorer writes once ended_at is set, and a correction
  // that un-finishes the match must reopen them. Only row editors write it.
  // Once per transition: a failed write rolls `isEnded` back, and retrying on
  // that would loop while offline.
  const isOver = state.matchOver;
  const synced = useRef<boolean | null>(null);
  useEffect(() => {
    if (!loaded || !access.canEditMatch || synced.current === isOver) return;
    synced.current = isOver;
    if (isOver === isEnded) return;
    setEnded(isOver).catch((error: unknown) =>
      console.warn('[control] could not sync ended_at', error)
    );
  }, [loaded, access.canEditMatch, isOver, isEnded, setEnded]);

  useEffect(() => {
    if (!deleted && status !== 'missing') return;
    void navigate({
      to: '/m/$',
      params: { _splat: `${matchId}/control` },
      search: { reason: deleted ? 'deleted' : 'bad' },
      replace: true,
    });
  }, [deleted, status, matchId, navigate]);

  return { row, match };
}
