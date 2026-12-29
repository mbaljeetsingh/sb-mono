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
  // A tennis game is its points since they were last at zero: which game of
  // the set that is can be typed over while it's played.
  const isLive = (state: RacquetState) =>
    isTennis || state.games.length === now.games.length;

  // State before each event; a point belongs to the game it was played in.
  let start: RacquetState | null = null;
  let marks: { side: SideId; slot: 1 | 2; text: string }[] = [];
  let before = reduce([], config);
  log.forEach((event, i) => {
    const after = reduce(log.slice(0, i + 1), config);
    // This game starts here, or starts over. The point that wins a tennis
    // match leaves its game's points up, though that game is over.
    const isWon =
      !before.matchOver && after.matchOver && event.type === 'point';
    const isAtZero = isTennis
      ? isWon || after.points.a + after.points.b === 0
      : isGameUnplayed(after);
    if (isAtZero && isLive(after)) {
      start = null;
      marks = [];
    } else if (event.type === 'point' && isLive(before)) {
      start ??= before;
      marks.push(markFor(event.side, after, config, kind));
    } else if (start && isTennis && event.type === 'score.correct') {
      // Another game of the set can be the other side's to serve.
      const isOther = after.servingSide !== before.servingSide;
      const { servingSide } = start;
      if (isOther) start = { ...start, servingSide: otherSide(servingSide) };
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
  return {
    side: winner,
    slot: 1,
    text: pointLabel(after.points, winner, after.inTiebreak, config),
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
