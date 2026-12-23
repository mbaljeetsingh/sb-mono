import { useEffect, useMemo } from 'react';
import type { Flight } from '@/features/tracking/ball-path';
import type { Tracked } from '@/features/tracking/draw-tracking';
import { drawnRallies } from '@/features/tracking/drawn-rallies';
import type { Rallies } from '@/features/tracking/match-rallies';
import {
  type PlayedGame,
  type VideoPoint,
  withRallies,
} from '@/lib/played-points';
import { keepRallyShots } from '@/lib/rally-shots';
import { scoredInTime, type SnapshotPlanEntry } from '@/lib/snapshot-plan';

type RalliesOptions = {
  matchId: string;
  games: readonly PlayedGame[];
  /** The points in the video, as lined up with it. */
  linedUp: readonly VideoPoint[];
  /** When each score shows, by the taps. */
  plan: readonly SnapshotPlanEntry[];
  /** Where the ball flew; null draws nothing. */
  flights: readonly Flight[] | null;
  /** None until they're counted. */
  rallies: Rallies;
};

/** Puts the rallies counted in the video where they belong: in its points and
 *  their scores, on its picture and in the match's stats. */
export function useRallies({
  matchId,
  games,
  linedUp,
  plan,
  flights,
  rallies,
}: RalliesOptions) {
  const points = useMemo(
    () => withRallies(linedUp, rallies),
    [linedUp, rallies]
  );
  useEffect(() => {
    if (rallies.size > 0) keepRallyShots(matchId, points);
  }, [matchId, rallies, points]);

  const scores = useMemo(() => scoredInTime(plan, points), [plan, points]);
  const tracked = useMemo((): Tracked | null => {
    if (!flights) return null;
    const passes = new Set([...rallies.values()].flatMap((r) => r.passes));
    return {
      flights: flights.filter((flight) => !passes.has(flight)),
      rallies: drawnRallies(games, rallies),
    };
  }, [flights, games, rallies]);

  return { points, scores, tracked };
}
