import { reduceEach } from '../sports/badminton/reducer';
import type { RacquetConfig, RacquetEvent } from '../sports/racquet-shared';
import { type RallySheet, rallySheet } from './rally-sheet';
import type { Reduce } from './scoring-text';

type Names = Parameters<typeof rallySheet>[3];

/**
 * The match record: one score sheet per game, rebuilt from the event log.
 * `rallySheet` draws the live game, so each game is the log cut just before
 * the event that opened the next (the last game is the whole log): starting
 * it, or a red card in the break. Tennis has no per-game sheets here: its
 * record is the set table.
 */
export function gameSheets(
  events: readonly RacquetEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  names: Names
): RallySheet[] {
  if (config.scoring === 'tennis') return [];
  // By the game's place in the match. A correction can go back into one: its
  // later sheet has it all, and those after it are gone until they're played.
  const sheets: RallySheet[] = [];
  const draw = (game: number, cut: number) => {
    const log = events.slice(0, cut);
    sheets[game - 1] = rallySheet(log, reduce, config, names);
  };
  let at = 0;
  let last = 1;
  reduceEach(events, config, (before, after) => {
    if (after.games.length > before.games.length) draw(last, at);
    last = after.games.length;
    at += 1;
  });
  draw(last, events.length);
  return sheets.slice(0, last).filter((sheet) => sheet.marks.length);
}
