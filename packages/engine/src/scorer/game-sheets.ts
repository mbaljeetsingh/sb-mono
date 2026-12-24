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
  const cuts: number[] = [];
  let at = 0;
  reduceEach(events, config, (before, after) => {
    if (after.games.length > before.games.length) cuts.push(at);
    at += 1;
  });
  // A correction can go back into a game: its later sheet has it all.
  const sheets = new Map<string, RallySheet>();
  for (const cut of [...cuts, events.length]) {
    const sheet = rallySheet(events.slice(0, cut), reduce, config, names);
    if (sheet.marks.length) sheets.set(sheet.title, sheet);
  }
  return [...sheets.values()];
}
