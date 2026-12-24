// The run of play: who won each rally of the game on show, in order, and
// where the interval fell. A broadcast strip draws one mark per rally, so this
// needs the event log; the state alone only has the score it adds up to.
//
// Each prefix of the log is replayed through the engine rather than reading
// the events directly, so whatever the engine decides (a red card's point, a
// score correction that ends a game, a point after match end that it ignores)
// the strip agrees with the score beside it. Undo deletes events from the
// log, so it needs nothing here.

import {
  isGameUnplayed,
  isTypedLog,
  type RacquetConfig,
  type RacquetEvent,
  reduceRacquet,
} from '@sb/engine';
import type { SideKey } from './types';

export type RunOfPlay = {
  /** Rally winners in order, for the current game (between games: the game
   *  just finished). */
  marks: SideKey[];
  /** The interval fell after this many marks; null when it hasn't. */
  intervalAfter: number | null;
};

/** Who a rally-deciding event gave the rally to, or null for events that
 *  aren't rallies. A red card is a fault: the rally goes to the opponent. */
const rallyWinner = (ev: RacquetEvent): SideKey | null => {
  if (ev.type === 'point') return ev.side === 'A' ? 'a' : 'b';
  if (ev.type === 'penalty' && ev.card === 'red')
    return ev.side === 'A' ? 'b' : 'a';
  return null;
};

/** The run of play for the game on show. Null for tennis-tier scoring, where
 *  a rally is a point inside a game inside a set and a strip of every point
 *  says less than the set score, and for a match with no rally in it that's
 *  over or typed in afterwards (a club's 1–1 too): its strip would only
 *  ever be empty. */
export function runOfPlay(
  events: readonly RacquetEvent[],
  config: RacquetConfig
): RunOfPlay | null {
  if (config.scoring === 'tennis') return null;
  // One strip a game, by its place in the match.
  const strips: RunOfPlay[] = [];
  const empty = (): RunOfPlay => ({ marks: [], intervalAfter: null });
  let hasRally = false;
  let now = reduceRacquet([], config);
  events.forEach((ev, i) => {
    const prev = now;
    now = reduceRacquet(events.slice(0, i + 1), config);
    const winner = prev.matchOver ? null : rallyWinner(ev);
    const game = now.games.length - 1;
    // A game starts here, or starts over; a rally in the break starts one too.
    if (isGameUnplayed(now) || (winner && prev.betweenGames)) {
      strips[game] = empty();
    }
    if (!winner) return;
    hasRally = true;
    const strip = (strips[game] ??= empty());
    strip.marks.push(winner);
    if (now.atInterval && !prev.atInterval) {
      strip.intervalAfter ??= strip.marks.length;
    }
  });
  if (!hasRally && (now.matchOver || isTypedLog(events))) return null;
  return strips[now.games.length - 1] ?? empty();
}
