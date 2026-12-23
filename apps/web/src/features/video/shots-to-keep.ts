// What a video tells its match: how many shots the rallies had. The match can be
// in other videos too, so one takes back only the counts it gave.

import type { RallyShotsPatch } from '@sb/sync';
import type { Rallies } from '@/features/tracking/match-rallies';
import type { VideoPoint } from '@/lib/played-points';

/** Where in the video each point was scored whose shots it gave, by the id. */
export type Given = ReadonlyMap<string, number>;

export const shotsToKeep = (
  points: readonly VideoPoint[],
  rallies: Rallies,
  given: Given
): { shots: RallyShotsPatch; given: Given } => {
  const places = new Map(
    points.map(({ id, videoScoredMs }) => [id, videoScoredMs])
  );
  const counted = points.flatMap(({ id }) => {
    const shots = rallies.get(id)?.shots?.length;
    return shots ? [[id, shots] as const] : [];
  });
  // Lined up another way since, or not in the video after all: those were the
  // shots of another rally.
  const wrong = [...given.keys()].filter(
    (id) => places.get(id) !== given.get(id)
  );
  const right = new Map(given);
  for (const id of wrong) right.delete(id);
  for (const [id] of counted) right.set(id, places.get(id)!);
  return {
    shots: Object.fromEntries<number | null>([
      ...wrong.map((id) => [id, null] as const),
      ...counted,
    ]),
    given: right,
  };
};
