import type { SportId } from '@sb/sync';
import type { ClubSlot } from './club-table';

// Results group the same pairing's games on one day into one row: the same
// two sides (partners in either order, either end), the same sport. Each
// game stays its own match; only the list puts them together.

type Score = { a: number; b: number };

/** A finished club match, as Results groups it. */
export type ResultItem = {
  id: string;
  sport: SportId;
  isDoubles: boolean;
  /** The club player id in each box. */
  slots: Partial<Record<ClubSlot, string>>;
  gamesWon: Score;
  /** The finished games' scores, in order. */
  games: Score[];
  /** Its day's heading ("Today", "Mon 7 Dec"). */
  day: string;
  /** Its local date ("2026-12-12"): the group's key, which outlasts
   *  midnight and reads the same in any language. */
  dayKey: string;
};

export type PairingGroup<T extends ResultItem> = {
  key: string;
  day: string;
  /** Newest first, as given; the first sets which side is A. */
  items: T[];
  /** Games each side won, across the group. */
  gamesWon: Score;
  /** Every game, oldest first, from side A's view. */
  games: Score[];
};

const flip = (s: Score): Score => ({ a: s.b, b: s.a });

/** A side's players, in any order; null when a box has no club player. */
function sideKey(item: ResultItem, side: 'a' | 'b'): string | null {
  const boxes: ClubSlot[] = item.isDoubles
    ? [`${side}1`, `${side}2`]
    : [`${side}1`];
  const ids = boxes.map((box) => item.slots[box]);
  if (ids.some((id) => !id)) return null;
  return [...(ids as string[])].sort().join('+');
}

/** Whether every box in play has a club player: only then does a game join
 *  its pairing's row. */
export const hasClubPlayers = (item: Pick<ResultItem, 'isDoubles' | 'slots'>) =>
  (item.isDoubles
    ? (['a1', 'a2', 'b1', 'b2'] as const)
    : (['a1', 'b1'] as const)
  ).every((box) => !!item.slots[box]);

/** Whether an item has its sides the other way round from `first`, the
 *  group's newest: its scores flip to read from the group's side A. */
export const isFlippedFrom = (item: ResultItem, first: ResultItem) =>
  sideKey(item, 'a') !== sideKey(first, 'a');

/**
 * Group results (newest first) by day and pairing. A group sits where its
 * newest game is; a game whose players aren't all from the club's list
 * stays on its own.
 */
export function groupByPairing<T extends ResultItem>(
  items: readonly T[]
): PairingGroup<T>[] {
  const groups = new Map<string, PairingGroup<T>>();
  const sideA = new Map<string, string>();
  for (const item of items) {
    const a = sideKey(item, 'a');
    const b = sideKey(item, 'b');
    const key =
      a && b
        ? [
            item.dayKey,
            item.sport,
            item.isDoubles,
            [a, b].sort().join(' v '),
          ].join('|')
        : `solo|${item.id}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        key,
        day: item.day,
        items: [item],
        gamesWon: { ...item.gamesWon },
        games: [],
      });
      if (a) sideA.set(key, a);
      continue;
    }
    group.items.push(item);
    const isFlipped = sideA.get(key) !== a;
    const won = isFlipped ? flip(item.gamesWon) : item.gamesWon;
    group.gamesWon.a += won.a;
    group.gamesWon.b += won.b;
  }
  // The games read in the order they were played.
  for (const group of groups.values()) {
    const ref = sideA.get(group.key);
    group.games = [...group.items]
      .reverse()
      .flatMap((item) =>
        sideKey(item, 'a') === ref || !ref ? item.games : item.games.map(flip)
      );
  }
  return [...groups.values()];
}
