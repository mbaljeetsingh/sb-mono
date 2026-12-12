import type { SportId } from '@sb/sync';
import type { ClubResult, ClubSlot } from './club-table';

// Even teams for a doubles game: of the three ways four players can pair
// up, the one whose sides are closest in strength. A player's strength is
// their share of games won in the club's results for the sport, pulled
// towards a half by one win and one loss, so someone with two games isn't
// rated as surely as someone with forty.

export type Pair = [string, string];

export type Split = {
  a: Pair;
  b: Pair;
  /** Side A's share of the two sides' strength, 0–1: 0.5 is even. */
  share: number;
  /** Times the two pairs have played as partners, together. */
  partnered: number;
};

const SIDE_OF: Record<ClubSlot, 'a' | 'b'> = {
  a1: 'a',
  a2: 'a',
  b1: 'b',
  b2: 'b',
};

/** The three ways to pair `ids` up, fairest first; ties go to the pairs
 *  that have partnered least, for a change of partners. */
export function evenSplits(
  ids: readonly [string, string, string, string],
  results: readonly ClubResult[],
  sport: SportId
): Split[] {
  const played = new Map<string, { won: number; of: number }>();
  const partners = new Map<string, number>();
  const pairKey = (x: string, y: string) => [x, y].sort().join('+');
  for (const result of results) {
    if (result.sport !== sport || !result.isDoubles) continue;
    const { a, b } = result.gamesWon;
    if (a + b === 0) continue;
    for (const [slot, id] of Object.entries(result.slots) as [
      ClubSlot,
      string | undefined,
    ][]) {
      if (!id) continue;
      const row = played.get(id) ?? { won: 0, of: 0 };
      row.of += a + b;
      row.won += SIDE_OF[slot] === 'a' ? a : b;
      played.set(id, row);
    }
    for (const side of ['a', 'b'] as const) {
      const x = result.slots[`${side}1`];
      const y = result.slots[`${side}2`];
      if (x && y) {
        const key = pairKey(x, y);
        partners.set(key, (partners.get(key) ?? 0) + 1);
      }
    }
  }
  const strength = (id: string) => {
    const row = played.get(id) ?? { won: 0, of: 0 };
    return (row.won + 1) / (row.of + 2);
  };
  const [p, q, r, s] = ids;
  const pairings: [Pair, Pair][] = [
    [
      [p, q],
      [r, s],
    ],
    [
      [p, r],
      [q, s],
    ],
    [
      [p, s],
      [q, r],
    ],
  ];
  return pairings
    .map(([a, b]): Split => {
      const sa = strength(a[0]) + strength(a[1]);
      const sb = strength(b[0]) + strength(b[1]);
      return {
        a,
        b,
        share: sa / (sa + sb),
        partnered:
          (partners.get(pairKey(...a)) ?? 0) +
          (partners.get(pairKey(...b)) ?? 0),
      };
    })
    .sort(
      (x, y) =>
        Math.abs(x.share - 0.5) - Math.abs(y.share - 0.5) ||
        x.partnered - y.partnered
    );
}

/** Whether any of `ids` has a game to go by. */
export const hasGamesFor = (
  ids: readonly string[],
  results: readonly ClubResult[],
  sport: SportId
) =>
  results.some(
    (result) =>
      result.sport === sport &&
      result.isDoubles &&
      Object.values(result.slots).some((id) => !!id && ids.includes(id))
  );
