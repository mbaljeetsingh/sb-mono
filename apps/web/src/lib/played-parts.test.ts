import { describe, expect, it } from 'vite-plus/test';
import {
  afterBreak,
  lengthOfParts,
  placeInParts,
  playedParts,
  stepInParts,
} from './played-parts';

const parts = [
  { startMs: 10_000, endMs: 20_000 },
  { startMs: 30_000, endMs: 35_000 },
];

describe('playedParts', () => {
  it('leaves out only breaks worth a jump', () => {
    expect(
      playedParts([
        { startMs: 10_000, endMs: 20_000 },
        { startMs: 21_000, endMs: 26_000 },
        { startMs: 30_000, endMs: 35_000 },
      ])
    ).toEqual([
      { startMs: 10_000, endMs: 26_000 },
      { startMs: 30_000, endMs: 35_000 },
    ]);
  });

  it('takes a clip within a point, or across two', () => {
    expect(playedParts([...parts, { startMs: 12_000, endMs: 14_000 }])).toEqual(
      parts
    );
    expect(playedParts([...parts, { startMs: 18_000, endMs: 31_000 }])).toEqual(
      [{ startMs: 10_000, endMs: 35_000 }]
    );
  });
});

describe('afterBreak', () => {
  it('says where a break ends, and nothing during a part', () => {
    expect(afterBreak(parts, 0)).toBe(10_000);
    expect(afterBreak(parts, 15_000)).toBeNull();
    expect(afterBreak(parts, 20_000)).toBe(30_000);
  });

  it('stays put where a jump landed a little early', () => {
    expect(afterBreak(parts, 29_900)).toBeNull();
  });

  it('lets the video run on after the last part', () => {
    expect(afterBreak(parts, 36_000)).toBeNull();
  });
});

describe('stepInParts', () => {
  it('goes back into the part before a break, not into the break', () => {
    expect(stepInParts(parts, 33_000, -10_000)).toBe(13_000);
    expect(stepInParts(parts, 33_000, -2_000)).toBe(31_000);
  });

  it('goes on into the part after it', () => {
    expect(stepInParts(parts, 18_000, 10_000)).toBe(38_000);
    expect(stepInParts(parts, 18_000, 4_000)).toBe(32_000);
    expect(stepInParts(parts, 25_000, 1_000)).toBe(31_000);
  });

  it('goes no further back than the first part', () => {
    expect(stepInParts(parts, 12_000, -10_000)).toBe(10_000);
    expect(stepInParts(parts, 0, -10_000)).toBe(10_000);
  });

  it('goes by the video after the last part', () => {
    expect(stepInParts(parts, 50_000, 10_000)).toBe(60_000);
    expect(stepInParts(parts, 50_000, -10_000)).toBe(40_000);
  });

  it('goes by the video without any parts', () => {
    expect(stepInParts([], 50_000, -10_000)).toBe(40_000);
  });
});

describe('placeInParts', () => {
  it('puts the parts one after the other', () => {
    expect(placeInParts(parts, 10_000)).toBe(0);
    expect(placeInParts(parts, 19_999)).toBe(9_999);
    expect(placeInParts(parts, 30_000)).toBe(10_000);
    expect(lengthOfParts(parts)).toBe(15_000);
  });

  it('has no place for a break', () => {
    for (const ms of [9_999, 20_000, 29_999, 35_000]) {
      expect(placeInParts(parts, ms)).toBeNull();
    }
  });
});
