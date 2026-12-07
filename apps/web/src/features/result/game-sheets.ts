import type { RacquetConfig } from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { type RallySheet, rallySheet } from '@/features/control/rally-sheet';
import type { Reduce } from '@/features/control/scoring-text';

type Names = Parameters<typeof rallySheet>[3];

/**
 * The match record: one score sheet per game, rebuilt from the event log.
 * `rallySheet` draws the live game, so each game is the log cut just before
 * the `game.end` that closed it (the last game is the whole log). Tennis
 * has no per-game sheets here: its record is the set table.
 */
export function gameSheets(
  events: readonly MatchEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  names: Names
): RallySheet[] {
  if (config.scoring === 'tennis') return [];
  const cuts = events.flatMap((event, i) =>
    event.type === 'game.end' ? [i] : []
  );
  const seen = new Set<string>();
  return [...cuts, events.length]
    .map((cut) => rallySheet(events.slice(0, cut), reduce, config, names))
    .filter((sheet) => {
      if (!sheet.marks.length || seen.has(sheet.title)) return false;
      seen.add(sheet.title);
      return true;
    });
}
