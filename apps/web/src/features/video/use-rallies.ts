import type { RallyShotsPatch } from '@sb/sync';
import { useEffect, useMemo, useRef } from 'react';
import type { Flight } from '@/features/tracking/ball-path';
import type { Tracked } from '@/features/tracking/draw-tracking';
import { drawnRallies } from '@/features/tracking/drawn-rallies';
import type { Rallies } from '@/features/tracking/match-rallies';
import {
  type PlayedGame,
  type VideoPoint,
  withRallies,
} from '@/lib/played-points';
import { scoredInTime, type SnapshotPlanEntry } from '@/lib/snapshot-plan';
import { type Given, shotsToKeep } from './shots-to-keep';

type RalliesOptions = {
  games: readonly PlayedGame[];
  /** The points in the video, as lined up with it. */
  linedUp: readonly VideoPoint[];
  /** When each score shows, by the taps. */
  plan: readonly SnapshotPlanEntry[];
  /** Where the ball flew; null draws nothing. */
  flights: readonly Flight[] | null;
  /** None until they're counted. */
  rallies: Rallies;
  /** Has to stay the same function: a new one is told again. */
  onCounted: (shots: RallyShotsPatch) => void;
};

/** Puts the rallies counted in the video where they belong: in its points and
 *  their scores, on its picture and in the match's stats. */
export function useRallies({
  games,
  linedUp,
  plan,
  flights,
  rallies,
  onCounted,
}: RalliesOptions) {
  const points = useMemo(
    () => withRallies(linedUp, rallies),
    [linedUp, rallies]
  );
  const given = useRef<Given>(new Map());
  useEffect(() => {
    const next = shotsToKeep(linedUp, rallies, given.current);
    given.current = next.given;
    if (Object.keys(next.shots).length > 0) onCounted(next.shots);
  }, [linedUp, rallies, onCounted]);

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
