import type { SideId } from '@sb/engine';
import type { ClubPlayer } from './club-players';
import {
  type ClubResult,
  type ClubSlot,
  gameWinners,
  isCounted,
  localDay,
  SIDE_OF,
  type TableOptions,
} from './club-table';

// One player's numbers behind their leaderboard row: the games the table
// counts (its sport, doubles or singles, and period), read from the scores
// already saved. Pure, so the rules are tested here.

/** Games the player's sheet shows as form; the table shows fewer. */
export const PLAYER_FORM_GAMES = 10;

/** Games with a partner, or against a side, before they can be the best
 *  partner or the hardest side: one lucky game says little. */
export const MIN_GAMES_TOGETHER = 3;

/** A close game is decided by this many or fewer: 21–19, 22–20 and 30–29;
 *  11–9 in table tennis; 6–4 and 7–6 in a set. */
const CLOSE_MARGIN = 2;

export type Tally = { played: number; won: number };

/** A partner, or the other side, and the games with or against them. */
export type PlayerTally = Tally & {
  /** A partner or a singles opponent: one id; a doubles pair: two. */
  ids: string[];
  name: string;
};

export type BiggestWin = {
  /** The player's side first. */
  mine: number;
  theirs: number;
  /** Doubles: who they won it with. */
  partner: string | null;
  opponents: string;
  endedAt: string;
};

export type PlayerStats = Tally & {
  /** The last games, oldest first: true for a win. */
  form: boolean[];
  /** The run they're on, up to their latest game. */
  streak: { isWin: boolean; length: number } | null;
  /** The different days they played on. */
  days: number;
  /** Games decided by two or fewer; null when no game's score was kept. */
  close: Tally | null;
  biggestWin: BiggestWin | null;
  /** Doubles: each partner, most games together first. */
  partners: PlayerTally[];
  best: PlayerTally | null;
  /** The other side, a pair in doubles: most games against first. */
  opponents: PlayerTally[];
  hardest: PlayerTally | null;
};

const PARTNER_SLOT: Record<ClubSlot, ClubSlot> = {
  a1: 'a2',
  a2: 'a1',
  b1: 'b2',
  b2: 'b1',
};

const OTHER_SIDE: Record<SideId, ClubSlot[]> = {
  A: ['b1', 'b2'],
  B: ['a1', 'a2'],
};

const rate = (t: Tally) => t.won / t.played;

/** Most games first, then the better record, then by name. */
const byGames = (x: PlayerTally, y: PlayerTally) =>
  y.played - x.played || rate(y) - rate(x) || x.name.localeCompare(y.name);

/** The tallies with enough games to judge, when there are two or more to
 *  choose between. */
const judged = (tallies: readonly PlayerTally[]) => {
  const enough = tallies.filter((t) => t.played >= MIN_GAMES_TOGETHER);
  return enough.length >= 2 ? enough : [];
};

/** The partner they win most with, if they win more than they lose. */
function bestOf(partners: readonly PlayerTally[]): PlayerTally | null {
  const best = judged(partners).sort(
    (x, y) => rate(y) - rate(x) || y.played - x.played
  )[0];
  return best && best.won * 2 > best.played ? best : null;
}

/** The side they beat least, if they lose to it more than they beat it. */
function hardestOf(opponents: readonly PlayerTally[]): PlayerTally | null {
  const hardest = judged(opponents).sort(
    (x, y) => rate(x) - rate(y) || y.played - x.played
  )[0];
  return hardest && hardest.won * 2 < hardest.played ? hardest : null;
}

export function playerStats(
  results: readonly ClubResult[],
  players: readonly ClubPlayer[],
  playerId: string,
  options: TableOptions
): PlayerStats {
  // Removed players too: they keep their name on past games.
  const names = new Map(players.map((p) => [p.id, p.name]));
  const outcomes: boolean[] = [];
  const days = new Set<string>();
  const close: Tally = { played: 0, won: 0 };
  let hasScores = false;
  let biggestWin: BiggestWin | null = null;
  const partners = new Map<string, PlayerTally>();
  const opponents = new Map<string, PlayerTally>();
  const tally = (
    into: Map<string, PlayerTally>,
    ids: string[],
    isWin: boolean
  ) => {
    const key = [...ids].sort().join(' ');
    const entry = into.get(key) ?? {
      ids,
      name: ids.map((id) => names.get(id)).join(' & '),
      played: 0,
      won: 0,
    };
    entry.played += 1;
    if (isWin) entry.won += 1;
    into.set(key, entry);
  };
  const inOrder = results
    .filter((r) => isCounted(r, options))
    .sort((x, y) => Date.parse(x.endedAt) - Date.parse(y.endedAt));
  for (const result of inOrder) {
    const slot = (Object.keys(result.slots) as ClubSlot[]).find(
      (s) => result.slots[s] === playerId
    );
    const winners = gameWinners(result);
    if (!slot || !winners.length) continue;
    const side = SIDE_OF[slot];
    // Only club players: a name typed in for one game isn't a partner.
    const partnerId = result.isDoubles
      ? result.slots[PARTNER_SLOT[slot]]
      : undefined;
    const partner = partnerId && names.has(partnerId) ? partnerId : null;
    const otherIds = OTHER_SIDE[side].flatMap((s) => result.slots[s] ?? []);
    const others =
      otherIds.length === (result.isDoubles ? 2 : 1) &&
      otherIds.every((id) => names.has(id))
        ? otherIds
        : null;
    // The scores, when every game's was kept.
    const scores =
      result.games?.length === winners.length ? result.games : undefined;
    days.add(localDay(new Date(result.endedAt)));
    for (const [index, winner] of winners.entries()) {
      const isWin = winner === side;
      outcomes.push(isWin);
      if (partner) tally(partners, [partner], isWin);
      if (others) tally(opponents, others, isWin);
      const game = scores?.[index];
      if (!game) continue;
      hasScores = true;
      const mine = side === 'A' ? game.a : game.b;
      const theirs = side === 'A' ? game.b : game.a;
      if (Math.abs(mine - theirs) <= CLOSE_MARGIN) {
        close.played += 1;
        if (isWin) close.won += 1;
      }
      // Level margins: the latest.
      if (
        isWin &&
        (!biggestWin || mine - theirs >= biggestWin.mine - biggestWin.theirs)
      ) {
        biggestWin = {
          mine,
          theirs,
          partner: partner ? (names.get(partner) ?? null) : null,
          opponents: otherIds.map((id) => names.get(id) ?? '?').join(' & '),
          endedAt: result.endedAt,
        };
      }
    }
  }
  const last = outcomes.at(-1);
  let run = 0;
  while (run < outcomes.length && outcomes.at(-1 - run) === last) run += 1;
  const streak = last === undefined ? null : { isWin: last, length: run };
  const partnerList = [...partners.values()].sort(byGames);
  const opponentList = [...opponents.values()].sort(byGames);
  return {
    played: outcomes.length,
    won: outcomes.filter(Boolean).length,
    form: outcomes.slice(-PLAYER_FORM_GAMES),
    streak,
    days: days.size,
    close: hasScores ? close : null,
    biggestWin,
    partners: partnerList,
    best: bestOf(partnerList),
    opponents: opponentList,
    hardest: hardestOf(opponentList),
  };
}

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix = ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[
    n % 10
  ];
  return `${n}${suffix ?? 'th'}`;
}
