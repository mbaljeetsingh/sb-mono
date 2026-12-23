import { describe, expect, it } from 'vite-plus/test';
import type { Rallies } from '@/features/tracking/match-rallies';
import type { VideoPoint } from '@/lib/played-points';
import { shotsToKeep } from './shots-to-keep';

const pointsAt = (places: Record<string, number>) =>
  Object.entries(places).map(
    ([id, videoScoredMs]) => ({ id, videoScoredMs }) as VideoPoint
  );
const withShots = (counts: Record<string, number | null>) =>
  new Map(
    Object.entries(counts).map(([id, count]) => [
      id,
      { shots: count === null ? null : Array.from({ length: count }) },
    ])
  ) as unknown as Rallies;
const NONE = withShots({});

describe('shotsToKeep', () => {
  it('gives the rallies counted here, and says nothing of the others', () => {
    const points = pointsAt({ a: 1_000, b: 2_000, c: 3_000 });
    const rallies = withShots({ a: 4, b: null });
    expect(shotsToKeep(points, rallies, new Map()).shots).toEqual({ a: 4 });
  });

  it('takes back what it gave once a game is lined up another way', () => {
    const { given } = shotsToKeep(
      pointsAt({ a: 1_000, b: 2_000 }),
      withShots({ a: 4, b: 6 }),
      new Map()
    );
    // Moved, and not counted there yet.
    const moved = shotsToKeep(pointsAt({ a: 1_000, b: 9_000 }), NONE, given);
    expect(moved.shots).toEqual({ b: null });
    // Counted there now.
    const again = shotsToKeep(
      pointsAt({ a: 1_000, b: 9_000 }),
      withShots({ a: 4, b: 3 }),
      moved.given
    );
    expect(again.shots).toEqual({ a: 4, b: 3 });
    // And not in this video after all.
    expect(
      shotsToKeep(pointsAt({ a: 1_000 }), NONE, again.given).shots
    ).toEqual({ b: null });
  });

  it('leaves the counts of a game it never counted', () => {
    const lined = shotsToKeep(pointsAt({ a: 1_000 }), NONE, new Map());
    const moved = shotsToKeep(pointsAt({ a: 5_000 }), NONE, lined.given);
    expect(moved.shots).toEqual({});
  });
});
