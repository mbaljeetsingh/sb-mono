// About how many shots each rally of a match had, as counted in its video
// (features/tracking). Kept on this device, for the match's stats: they show
// without the video.

import { prefKeys } from '@sb/app';
import { readStorage, writeStorage } from '@/hooks/use-local-storage';

/** By the point's id; one that wasn't counted is missing. */
export type RallyShots = Readonly<Record<string, number>>;

export const isRallyShots = (value: unknown): value is RallyShots =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every((shots) => typeof shots === 'number');

/** Keeps the counts of these points, over what was kept of them before: one
 *  without a count loses it. The rest stays: a match can be in several videos. */
export const keepRallyShots = (
  matchId: string,
  points: readonly { id: string; shots?: number }[]
): void => {
  const key = prefKeys.rallyShots(matchId);
  const kept = new Map(Object.entries(readStorage(key, {}, isRallyShots)));
  for (const { id, shots } of points) {
    if (shots) kept.set(id, shots);
    else kept.delete(id);
  }
  writeStorage(key, Object.fromEntries(kept));
};
