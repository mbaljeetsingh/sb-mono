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
  type RacquetState,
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

const completed = (s: RacquetState) => s.gamesWon.a + s.gamesWon.b;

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
  let marks: SideKey[] = [];
  let intervalAfter: number | null = null;
  let game = 0;
  let hasRally = false;
  let prev = reduceRacquet([], config);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i]!;
    const winner = rallyWinner(ev);
    const next = reduceRacquet(events.slice(0, i + 1), config);
    // The game on show, set back to 0–0, starts over.
    if (
      ev.type === 'score.correct' &&
      isGameUnplayed(next) &&
      completed(next) === game
    ) {
      marks = [];
      intervalAfter = null;
    }
    if (!winner || prev.matchOver) {
      prev = next;
      continue;
    }
    // A rally belongs to the game that was in play before it: the one that
    // wins a game still goes on that game's strip.
    if (completed(prev) !== game) {
      game = completed(prev);
      marks = [];
      intervalAfter = null;
    }
    marks.push(winner);
    hasRally = true;
    if (next.atInterval && !prev.atInterval && intervalAfter === null) {
      intervalAfter = marks.length;
    }
    prev = next;
  }
  if (!hasRally && (prev.matchOver || isTypedLog(events))) return null;
  // A manual game end or a correction can start the next game with no rally
  // in it yet: its strip is empty.
  if (completed(prev) !== game && !prev.betweenGames && !prev.matchOver) {
    return { marks: [], intervalAfter: null };
  }
  return { marks, intervalAfter };
}
