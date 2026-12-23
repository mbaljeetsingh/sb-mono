// What the picture says about the rallies, and when.

import { LONG_RALLY_MIN_SHOTS, type PlayedGame } from '@/lib/played-points';
import type { Rally } from './count-shots';
import type { Rallies } from './match-rallies';

export type DrawnRally = {
  /** Like "Point 20". */
  name: string;
  shots: Rally;
  /** How many the longest one before it had. */
  record: number;
};

/** In the order played. */
export const drawnRallies = (
  games: readonly PlayedGame[],
  rallies: Rallies
): DrawnRally[] => {
  let record = 0;
  return games.flatMap(({ points }) =>
    points.flatMap(({ id }, i) => {
      const shots = rallies.get(id)?.shots;
      if (!shots) return [];
      const rally = { name: `Point ${i + 1}`, shots, record };
      record = Math.max(record, shots.length);
      return [rally];
    })
  );
};

/** How long the count stays after the last shot. */
const STAY_MS = 3_000;
const FADE_MS = 200;

/** The rally going on at a moment, or just over. */
export const rallyAt = (
  rallies: readonly DrawnRally[],
  ms: number
): DrawnRally | null => {
  const rally = rallies.findLast(({ shots }) => shots[0]!.ms <= ms);
  return rally && ms < rally.shots.at(-1)!.ms + STAY_MS ? rally : null;
};

/** How long it is by then, and how clearly to say so: it fades in and out. */
export const countAt = ({ shots, record }: DrawnRally, ms: number) => {
  const count = shots.filter((shot) => shot.ms <= ms).length;
  return {
    count,
    isLongest: count > record && count >= LONG_RALLY_MIN_SHOTS,
    opacity: Math.min(
      1,
      (ms - shots[0]!.ms) / FADE_MS,
      (shots.at(-1)!.ms + STAY_MS - ms) / FADE_MS
    ),
  };
};
