import { describe, expect, it } from 'vite-plus/test';
import type { PlayedGame } from '@/lib/played-points';
import { countAt, drawnRallies, rallyAt } from './drawn-rallies';
import type { PlayedRally } from './match-rallies';

/** A shot a second. */
const rally = (startMs: number, count: number): PlayedRally => ({
  startMs,
  downMs: startMs + count * 1000,
  endMs: startMs + count * 1000,
  shots: Array.from({ length: count }, (_, i) => ({
    ms: startMs + i * 1000,
    at: null,
  })),
  passes: [],
});

const games = [
  { index: 0, points: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  { index: 1, points: [{ id: 'd' }] },
] as PlayedGame[];
const rallies = drawnRallies(
  games,
  new Map([
    ['a', rally(10_000, 7)],
    [
      'b',
      {
        startMs: 30_000,
        downMs: 39_000,
        endMs: 40_000,
        shots: null,
        passes: [],
      },
    ],
    ['c', rally(60_000, 7)],
    ['d', rally(90_000, 8)],
  ])
);

describe('drawnRallies', () => {
  it('names the points as the list does, without those not counted', () => {
    expect(rallies.map(({ name }) => name)).toEqual([
      'Point 1',
      'Point 3',
      'Point 1',
    ]);
  });
});

describe('rallyAt', () => {
  it('is the rally from its first shot until a moment after its last', () => {
    expect(rallyAt(rallies, 9_999)).toBeNull();
    expect(rallyAt(rallies, 10_000)).toBe(rallies[0]);
    expect(rallyAt(rallies, 18_000)).toBe(rallies[0]);
    expect(rallyAt(rallies, 20_000)).toBeNull();
  });
});

describe('countAt', () => {
  const [first] = rallies as [(typeof rallies)[number]];

  it('counts up shot by shot', () => {
    expect(countAt(first, 10_500)).toMatchObject({ count: 1, opacity: 1 });
    expect(countAt(first, 12_000).count).toBe(3);
    expect(countAt(first, 18_000).count).toBe(7);
  });

  it('says when it’s longer than every rally before it, and long', () => {
    const isLongestAfter = (shots: number) =>
      rallies.map(
        (drawn) =>
          countAt(drawn, drawn.shots[0]!.ms + (shots - 1) * 1000).isLongest
      );
    expect(isLongestAfter(5)).toEqual([false, false, false]);
    expect(isLongestAfter(6)).toEqual([true, false, false]);
    // As long as the first isn't longer.
    expect(isLongestAfter(7)).toEqual([true, false, false]);
    expect(isLongestAfter(8)).toEqual([true, false, true]);
  });

  it('fades in and out', () => {
    expect(countAt(first, 10_100).opacity).toBeCloseTo(0.5);
    expect(countAt(first, 18_900).opacity).toBeCloseTo(0.5);
  });
});
