import { prefKeys, type MatchView } from '@sb/app';
import type { SideId } from '@sb/engine';
import { useMemo } from 'react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { buildPlayedPoints } from '@/lib/played-points';
import { isRallyShots, type RallyShots } from '@/lib/rally-shots';

/** A rally whose shots were counted in the match's video, on this device. */
export type CountedRally = {
  /** Who won it. */
  side: SideId;
  /** Its game (or set), by its place in the match. */
  unit: number;
  /** About how many. */
  shots: number;
  score: { before: string; after: string };
};

const NONE: RallyShots = {};

export function useCountedRallies(
  matchId: string,
  { events, preset, config }: MatchView['match']
): CountedRally[] {
  const [shotsOf] = useLocalStorage(
    prefKeys.rallyShots(matchId),
    NONE,
    isRallyShots
  );
  return useMemo(() => {
    if (Object.keys(shotsOf).length === 0) return [];
    return buildPlayedPoints(events, preset.reducer, config).flatMap(
      ({ id, side, gameIndex, scoreText }) => {
        const shots = shotsOf[id];
        return shots
          ? [{ side, unit: gameIndex, shots, score: scoreText }]
          : [];
      }
    );
  }, [shotsOf, events, preset.reducer, config]);
}
