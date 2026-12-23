import { expect, test } from 'vite-plus/test';
import type { Flight } from './ball-path';
import { courtInView, fromCourt, inPicture } from './court-in-view';

/** A ball seen evenly from `left` to `right`, this many times. */
const ballBetween = (left: number, right: number, count: number): Flight =>
  Array.from({ length: count }, (_, i) => ({
    ms: i * 33,
    x: left + ((right - left) * i) / (count - 1),
    y: 0.1 + (0.2 * i) / (count - 1),
  }));

test('finds the court where the ball was seen', () => {
  const court = courtInView([ballBetween(0.4, 0.8, 1001)]);
  expect(court?.middle).toBeCloseTo(0.6);
  expect(court?.reach).toBeCloseTo(0.16);
  expect(court?.low).toBeCloseTo(0.28);
});

test('is hardly moved by a ball on the court next door', () => {
  const ours = ballBetween(0.4, 0.8, 1000);
  const alone = courtInView([ours])!;
  for (const [left, right] of [
    [0, 0.2],
    [0.9, 1],
  ] as const) {
    const court = courtInView([ours, ballBetween(left, right, 200)])!;
    expect(Math.abs(court.middle - alone.middle)).toBeLessThan(0.05);
    expect(court.reach / alone.reach).toBeGreaterThan(0.8);
    expect(court.reach / alone.reach).toBeLessThan(1.3);
  }
});

test('says nothing after too few spots', () => {
  expect(courtInView([ballBetween(0.4, 0.8, 200)])).toBeNull();
});

test('leads back to the same spot in the picture', () => {
  const court = { middle: 0.55, reach: 0.12, low: 0.3 };
  const [step] = fromCourt([{ ms: 0, x: 0.4, y: 0.1 }], court);
  const { x, y } = inPicture(step!, court);
  expect(x).toBeCloseTo(0.4);
  expect(y).toBeCloseTo(0.1);
});
