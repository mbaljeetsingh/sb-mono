import { describe, expect, it } from 'vite-plus/test';
import { groupByPairing, type ResultItem } from './club-results';

const result = (
  id: string,
  slots: ResultItem['slots'],
  games: [number, number][],
  day = 'Today'
): ResultItem => {
  const scores = games.map(([a, b]) => ({ a, b }));
  return {
    id,
    sport: 'badminton',
    isDoubles: Object.keys(slots).length === 4,
    slots,
    games: scores,
    gamesWon: {
      a: scores.filter((g) => g.a > g.b).length,
      b: scores.filter((g) => g.b > g.a).length,
    },
    day,
    dayKey: day,
  };
};

const rajAmit = { a1: 'raj', a2: 'amit' };
const nehaKaran = { b1: 'neha', b2: 'karan' };

describe('groupByPairing', () => {
  it('puts the same pairing on one day in one row, games in order', () => {
    // Newest first: a single game, then a best of 3 before it.
    const groups = groupByPairing([
      result('m3', { ...rajAmit, ...nehaKaran }, [[21, 17]]),
      result('m2', { a1: 'karan', a2: 'neha', b1: 'amit', b2: 'raj' }, [
        [15, 21],
        [21, 18],
        [19, 21],
      ]),
      result('m1', { a1: 'raj', a2: 'neha', b1: 'amit', b2: 'karan' }, [
        [21, 10],
      ]),
    ]);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([
      ['m3', 'm2'],
      ['m1'],
    ]);
    // m2 was played from the other ends: turned to Raj & Amit's side.
    expect(groups[0]!.gamesWon).toEqual({ a: 3, b: 1 });
    expect(groups[0]!.games).toEqual([
      { a: 21, b: 15 },
      { a: 18, b: 21 },
      { a: 21, b: 19 },
      { a: 21, b: 17 },
    ]);
  });

  it('keeps days, sports and partly typed-in players apart', () => {
    const groups = groupByPairing([
      result('m3', { ...rajAmit, ...nehaKaran }, [[21, 17]]),
      result('m2', { ...rajAmit, ...nehaKaran }, [[21, 17]], 'Yesterday'),
      result('m1', { a1: 'raj', a2: 'amit', b1: 'neha' }, [[21, 17]]),
    ]);
    expect(groups).toHaveLength(3);
  });
});
