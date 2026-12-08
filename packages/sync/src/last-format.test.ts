import { describe, expect, it } from 'vite-plus/test';
import {
  bestOfOptions,
  formatForSport,
  gamesToWinOf,
  seedFormat,
  toStoredFormat,
} from './last-format';

describe('seedFormat', () => {
  it('falls back to badminton singles, single game', () => {
    for (const stored of [
      undefined,
      null,
      'x',
      42,
      {},
      { sport: 'constructor' },
    ]) {
      expect(seedFormat(stored)).toEqual({
        sport: 'badminton',
        isDoubles: false,
        preset: 'badminton-21',
        bestOf: 1,
      });
    }
  });

  it('restores a valid stored format', () => {
    expect(
      seedFormat({
        sport: 'tennis',
        isDoubles: true,
        formatPreset: 'tennis-fast4',
        matchLength: 'best-of',
        bestOfN: 5,
      })
    ).toEqual({
      sport: 'tennis',
      isDoubles: true,
      preset: 'tennis-fast4',
      bestOf: 5,
    });
  });

  it('replaces a preset that belongs to another sport or no longer exists', () => {
    expect(
      seedFormat({ sport: 'tennis', formatPreset: 'badminton-15' }).preset
    ).toBe('tennis-official');
    expect(seedFormat({ sport: 'squash', formatPreset: 'gone' }).preset).toBe(
      'squash-par11'
    );
  });

  it('forces the only legal type for padel and squash', () => {
    expect(seedFormat({ sport: 'padel', isDoubles: false }).isDoubles).toBe(
      true
    );
    expect(seedFormat({ sport: 'squash', isDoubles: true }).isDoubles).toBe(
      false
    );
  });

  it('rejects an even or out-of-range best-of', () => {
    for (const bestOfN of [4, 1, 13, 2.5, '5']) {
      expect(seedFormat({ matchLength: 'best-of', bestOfN }).bestOf).toBe(3);
    }
  });
});

describe('formatForSport', () => {
  it("uses the sport's official preset and natural length", () => {
    expect(formatForSport('table-tennis', false)).toEqual({
      sport: 'table-tennis',
      isDoubles: false,
      preset: 'table-tennis',
      bestOf: 5,
    });
    expect(formatForSport('padel', false).isDoubles).toBe(true);
  });
});

it('round-trips through the stored shape', () => {
  const choice = {
    sport: 'pickleball',
    isDoubles: true,
    preset: 'pickleball-rally',
    bestOf: 3,
  } as const;
  expect(seedFormat(toStoredFormat(choice))).toEqual(choice);
  expect(toStoredFormat({ ...choice, bestOf: 1 })).toMatchObject({
    matchLength: 'single',
    bestOfN: 3,
  });
});

it('derives games to win and the best-of options', () => {
  expect([1, 3, 5, 7].map(gamesToWinOf)).toEqual([1, 2, 3, 4]);
  expect(bestOfOptions(3)).toEqual([1, 3, 5, 7]);
  expect(bestOfOptions(11)).toEqual([1, 3, 5, 7, 11]);
});
