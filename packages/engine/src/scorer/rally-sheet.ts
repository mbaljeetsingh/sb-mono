import {
  isGameUnplayed,
  pointLabel,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
  unitNoun,
} from '../sports/racquet-shared';
import { currentUnit, otherSide } from './control-derive';
import type { Reduce } from './scoring-text';

// The umpire's score sheet for the live game, rebuilt from the event log.
// Where the serve follows the rally (badminton, squash, pickleball) each new
// score is written under the player who serves next, as on a BWF sheet, so
// the sheet also records who served every rally. Where it doesn't (table
// tennis alternates, tennis keeps one server a game) the point is written
// under the side that won it.

export type SheetRow = { side: SideId; name: string; start: 'S' | 'R' | null };
export type SheetMark = { row: number; text: string };
export type RallySheet = {
  kind: 'server' | 'winner';
  title: string;
  note: string;
  rows: SheetRow[];
  /** One per rally, left to right. */
  marks: SheetMark[];
};

type Names = {
  team: (side: SideId) => string;
  player: (side: SideId, slot: 1 | 2) => string;
};

const key = (side: SideId) => (side === 'A' ? 'a' : 'b');

/** Which game a state is in: the set's game under tennis scoring. */
function gameKey(state: RacquetState, config: RacquetConfig): string {
  const unit = currentUnit(state);
  return config.scoring === 'tennis'
    ? `${state.games.length}:${unit.a + unit.b}`
    : String(state.games.length);
}

export function rallySheet(
  events: readonly RacquetEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  names: Names
): RallySheet {
  const log = events as RacquetEvent[];
  const isTennis = config.scoring === 'tennis';
  const kind =
    isTennis || config.serveRule === 'alternate' ? 'winner' : 'server';
  const now = reduce(log, config);
  const live = gameKey(now, config);

  // State before each event; a point belongs to the game it was played in.
  let start: RacquetState | null = null;
  let marks: { side: SideId; slot: 1 | 2; text: string }[] = [];
  let before = reduce([], config);
  log.forEach((event, i) => {
    const after = reduce(log.slice(0, i + 1), config);
    // This game, set back to 0–0, starts over.
    const isAtZero = isTennis
      ? after.points.a + after.points.b === 0
      : isGameUnplayed(after);
    if (
      event.type === 'score.correct' &&
      isAtZero &&
      gameKey(after, config) === live
    ) {
      start = null;
      marks = [];
    }
    if (event.type === 'point' && gameKey(before, config) === live) {
      start ??= before;
      marks.push(markFor(event.side, after, config, kind));
    }
    before = after;
  });
  const opening = start ?? now;
  const isDoubles = kind === 'server' && now.doubles;
  const rows: SheetRow[] = (['A', 'B'] as const).flatMap((side) =>
    (isDoubles ? ([1, 2] as const) : ([1] as const)).map((slot) => ({
      side,
      name: isDoubles ? names.player(side, slot) : names.team(side),
      start: startMark(opening, side, slot, isDoubles),
    }))
  );
  const rowOf = (side: SideId, slot: 1 | 2) =>
    (side === 'A' ? 0 : isDoubles ? 2 : 1) + (isDoubles ? slot - 1 : 0);
  return {
    kind,
    title: isTennis
      ? `${now.inTiebreak ? 'Tiebreak' : `Game ${gameNumber(now)}`}, point by point`
      : `${unitNoun(config) === 'set' ? 'Set' : 'Game'} ${now.games.length}, rally by rally`,
    note:
      kind === 'server'
        ? `New score goes under the next server${config.sport === 'badminton' ? ', as on a BWF score sheet' : ''}`
        : 'Each point is written under the side that won it',
    rows,
    marks: marks.map((m) => ({ row: rowOf(m.side, m.slot), text: m.text })),
  };
}

/** The game in play; between sets the next set opens with game 1, not the
 *  finished set's games + 1. */
const gameNumber = (state: RacquetState) => {
  if (state.betweenGames) return 1;
  const unit = currentUnit(state);
  return unit.a + unit.b + 1;
};

function markFor(
  winner: SideId,
  after: RacquetState,
  config: RacquetConfig,
  kind: RallySheet['kind']
): { side: SideId; slot: 1 | 2; text: string } {
  if (kind === 'server') {
    const side = after.servingSide;
    return {
      side,
      slot: after.serverSlot,
      text: String(currentUnit(after)[key(side)]),
    };
  }
  if (config.scoring !== 'tennis') {
    return {
      side: winner,
      slot: 1,
      text: String(currentUnit(after)[key(winner)]),
    };
  }
  const isGameWon = after.points.a + after.points.b === 0;
  return {
    side: winner,
    slot: 1,
    text: isGameWon
      ? 'G'
      : pointLabel(after.points, winner, after.inTiebreak, config),
  };
}

function startMark(
  state: RacquetState,
  side: SideId,
  slot: 1 | 2,
  isDoubles: boolean
): 'S' | 'R' | null {
  if (side === state.servingSide) {
    return !isDoubles || slot === state.serverSlot ? 'S' : null;
  }
  if (side === otherSide(state.servingSide)) {
    return !isDoubles || slot === state.receiverSlot ? 'R' : null;
  }
  return null;
}
