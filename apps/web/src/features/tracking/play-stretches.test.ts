import { describe, expect, test } from 'vite-plus/test';
import { playStretches, stretchesLeft } from './play-stretches';
import type { VideoPoint } from '@/lib/played-points';

const scoredAt = (...seconds: number[]) =>
  seconds.map(
    (sec) => ({ videoScoredMs: sec * 1000, longestMs: Infinity }) as VideoPoint
  );

describe('playStretches', () => {
  test('from a moment after the last point to a moment after the tap', () => {
    expect(playStretches(scoredAt(20, 40), 60_000)).toEqual([
      { startMs: 0, endMs: 21_600 },
      { startMs: 23_500, endMs: 41_600 },
    ]);
  });

  test('leaves out a break, and what is past the end of the video', () => {
    expect(playStretches(scoredAt(20, 200), 200_500)[1]).toEqual({
      startMs: 155_000,
      endMs: 200_500,
    });
  });

  test('leaves out the knock-up before the game was started', () => {
    const [first] = scoredAt(40) as [VideoPoint];
    const started = { ...first, longestMs: 18_000 };
    expect(playStretches([started], 60_000)).toEqual([
      { startMs: 22_000, endMs: 41_600 },
    ]);
  });

  test('two taps in a row leave nothing to track between them', () => {
    expect(playStretches(scoredAt(20, 21), 60_000)).toHaveLength(1);
  });
});

describe('stretchesLeft', () => {
  const stretches = playStretches(scoredAt(20, 40, 60), 90_000);
  const [first, second, third] = stretches;

  test('starts where the video is, then goes back to the beginning', () => {
    expect(stretchesLeft(stretches, [], 30_000)).toEqual([
      second,
      third,
      first,
    ]);
  });

  test('skips what is tracked, even if it was lined up a little off', () => {
    const tracked = [
      { startMs: second!.startMs + 1_000, endMs: second!.endMs + 1_000 },
    ];
    expect(stretchesLeft(stretches, tracked, 30_000)).toEqual([third, first]);
    const shifted = [
      { startMs: second!.startMs + 3_000, endMs: second!.endMs + 3_000 },
    ];
    expect(stretchesLeft(stretches, shifted, 0)).toHaveLength(3);
  });
});
