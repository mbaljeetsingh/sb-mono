import { applyUndo as applyRacquetUndo } from '../sports/badminton';
import { reduceEach } from '../sports/badminton/reducer';
import {
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
  unitNoun,
} from '../sports/racquet-shared';
import {
  completedGames,
  currentUnit,
  lastPointWinner,
  otherSide,
  scoreLabel,
} from './control-derive';

// The words the scoring screen says: what Undo would undo, the umpire's call,
// who serves to whom, and the game-end bar's lines. Pure, from the event log.

export type Reduce = (
  events: RacquetEvent[],
  config: RacquetConfig
) => RacquetState;

type Names = {
  team: (side: SideId) => string;
  player: (side: SideId, slot: 1 | 2) => string;
};

const key = (side: SideId) => (side === 'A' ? 'a' : 'b');
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** "21–17", with `first`'s score first. Under tennis scoring a game in
 *  progress reads in points (40–15); otherwise the live game or set. */
export function scoreLine(
  state: RacquetState,
  config: RacquetConfig,
  first: SideId
): string {
  const second = otherSide(first);
  const inGame =
    config.scoring === 'tennis' && state.points.a + state.points.b > 0;
  if (config.scoring === 'tennis' && !inGame) {
    const unit = currentUnit(state);
    return `${unit[key(first)]}–${unit[key(second)]}`;
  }
  return `${scoreLabel(state, config, first)}–${scoreLabel(state, config, second)}`;
}

/** The rally, start or end of a game, correction or swap that the engine's undo
 *  takes back, and its place in the log; null when there is none. */
function undone(
  events: readonly RacquetEvent[]
): { event: RacquetEvent; index: number } | null {
  const trimmed = applyRacquetUndo([...events]);
  const index = events.findIndex((event, i) => trimmed[i]?.id !== event.id);
  const event = events[index];
  return event ? { event, index } : null;
}

/** What Undo removes, in words: "Point to Arjun / Ravi, 14–12". null when
 *  there is nothing it would undo. */
export function undoSummary(
  events: readonly RacquetEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  team: (side: SideId) => string
): string | null {
  const log = events as RacquetEvent[];
  const state = reduce(log, config);
  const early = earlyEndUndo(
    log,
    state,
    reduce,
    config,
    lastPointWinner(log) ?? state.winner ?? 'A'
  );
  if (early) return early.summary;
  const last = undone(log);
  if (!last) return null;
  const { event, index } = last;
  const after = reduce(log.slice(0, index + 1), config);
  if (event.type === 'game.end') {
    return `Start of ${unitNoun(config)} ${after.games.length}`;
  }
  if (event.type === 'game.mercy') {
    const winner = boundaryTitle(after, config).winner ?? 'A';
    return `End of ${unitNoun(config)} ${after.games.length}, ${scoreLine(after, config, winner)}`;
  }
  if (event.type === 'partners.swap') {
    return `Partner swap, ${team(event.side)}`;
  }
  if (event.type !== 'point') return 'Score correction';
  const isTennisGameWon =
    config.scoring === 'tennis' && after.points.a + after.points.b === 0;
  const what = isTennisGameWon
    ? after.betweenGames || after.matchOver
      ? 'Set'
      : 'Game'
    : 'Point';
  return `${what} to ${team(event.side)}, ${scoreLine(after, config, event.side)}`;
}

/** Index of the walkover, retirement or disqualification that ended the
 *  match early, or -1. Undo takes that back: the engine's undo only trims
 *  rallies, game ends and corrections, so it would remove an earlier rally
 *  and leave the match over. */
export function earlyEndIndex(
  events: readonly RacquetEvent[],
  state: RacquetState
): number {
  if (!state.matchOver || !state.endReason || state.endReason === 'normal') {
    return -1;
  }
  return events.findLastIndex(
    (e) =>
      e.type === 'walkover' ||
      e.type === 'retirement' ||
      e.type === 'default' ||
      (e.type === 'penalty' && e.card === 'black')
  );
}

const EARLY_END_NOUN = {
  walkover: 'walkover',
  retirement: 'retirement',
  default: 'disqualification',
} as const;

/** What Undo does once the match ended early: "Undo walkover", the line for
 *  the Undo button, and the score it goes back to. null otherwise. */
export function earlyEndUndo(
  events: readonly RacquetEvent[],
  state: RacquetState,
  reduce: Reduce,
  config: RacquetConfig,
  first: SideId
): { label: string; summary: string; backTo: string } | null {
  const index = earlyEndIndex(events, state);
  if (index < 0 || !state.endReason || state.endReason === 'normal') {
    return null;
  }
  const noun = EARLY_END_NOUN[state.endReason];
  const before = reduce(
    events.filter((_, i) => i !== index),
    config
  );
  const backTo = scoreLine(before, config, first);
  return {
    label: `Undo ${noun}`,
    summary: `${capital(noun)}, back to ${backTo}`,
    backTo,
  };
}

/** The log after Undo: without the walkover, retirement or disqualification
 *  that ended the match early, otherwise the engine's undo. */
export function undoLog(
  events: readonly RacquetEvent[],
  state: RacquetState
): RacquetEvent[] {
  const end = earlyEndIndex(events, state);
  return end >= 0
    ? events.filter((_, i) => i !== end)
    : applyRacquetUndo([...events]);
}

/** The score Undo goes back to, with the last rally's winner first. */
export function undoTarget(
  events: readonly RacquetEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  first: SideId
): string {
  const before = reduce(
    applyRacquetUndo([...(events as RacquetEvent[])]),
    config
  );
  return scoreLine(before, config, first);
}

/** The umpire's call, server first: "14 serving 12", "11 all", "4–2–1"
 *  (pickleball doubles), "30–15", "Deuce", "Advantage Arjun". */
export function scoringCall(
  state: RacquetState,
  config: RacquetConfig,
  team: (side: SideId) => string
): string {
  const server = state.servingSide;
  const receiver = otherSide(server);
  const s = String(scoreLabel(state, config, server));
  const r = String(scoreLabel(state, config, receiver));
  if (config.scoring === 'tennis') {
    if (state.inTiebreak) return `${s}–${r}`;
    if (s === '40' && r === '40') return 'Deuce';
    if (s === 'AD') return `Advantage ${team(server)}`;
    if (r === 'AD') return `Advantage ${team(receiver)}`;
    return `${s}–${r}`;
  }
  if (config.scoring === 'side-out' && state.doubles) {
    return `${s}–${r}–${state.serverNumber}`;
  }
  return s === r ? `${s} all` : `${s} serving ${r}`;
}

/** "Arjun serves to Dev, right court". Table tennis has no service courts
 *  worth naming; squash serves from a box. */
export function serveSentence(
  state: RacquetState,
  sport: string,
  names: Names
): string {
  const server = state.servingSide;
  const receiver = otherSide(server);
  const who = state.doubles
    ? `${names.player(server, state.serverSlot)} serves to ${names.player(receiver, state.receiverSlot)}`
    : `${names.team(server)} serves to ${names.team(receiver)}`;
  if (sport === 'table-tennis') return who;
  const place = sport === 'squash' ? 'box' : 'court';
  return `${who}, ${state.serverCourt} ${place}`;
}

/** "Break, 1:47 left" or "Break over". */
export function breakLabel(secondsLeft: number | null): string {
  if (secondsLeft === null || secondsLeft <= 0) return 'Break over';
  const m = Math.floor(secondsLeft / 60);
  const s = String(secondsLeft % 60).padStart(2, '0');
  return `Break, ${m}:${s} left`;
}

/** Games or sets each team has won, in words: "one game each",
 *  "Arjun leads 2–1 in sets". */
export function standing(
  state: RacquetState,
  config: RacquetConfig,
  team: (side: SideId) => string
): string {
  const unit = unitNoun(config);
  const { a, b } = state.gamesWon;
  if (a === b) {
    const count = a === 1 ? 'one' : a === 2 ? 'two' : String(a);
    return `${count} ${unit}${a === 1 ? '' : 's'} each`;
  }
  const leader: SideId = a > b ? 'A' : 'B';
  return `${team(leader)} leads ${Math.max(a, b)}–${Math.min(a, b)} in ${unit}s`;
}

/** The game-end bar's heading: "Game 2 to", then the winner's name. */
export function boundaryTitle(
  state: RacquetState,
  config: RacquetConfig
): { lead: string; winner: SideId | null } {
  if (state.matchOver) {
    const lead =
      state.endReason === 'walkover'
        ? 'Walkover to'
        : state.endReason === 'retirement'
          ? 'Retirement, match to'
          : 'Match to';
    return { lead, winner: state.winner ?? null };
  }
  const game = currentUnit(state);
  return {
    lead: `${capital(unitNoun(config))} ${state.games.length} to`,
    winner: game.a > game.b ? 'A' : 'B',
  };
}

/** What the game-end bar says after a game- or match-ending rally. */
export type GameEndBoundary = {
  lead: string;
  winner: { side: SideId; name: string } | null;
  detail: string;
  /** "Undo point", "Undo correction", "Undo win" for a game ended at 7–0, or
   *  "Undo walkover" when the match ended early. */
  undoLabel: string;
  /** "Back to 20–19": the score Undo returns to. */
  backTo: string;
  isMatchOver: boolean;
  /** When the break between games began. */
  breakSince: number | null;
  /** "Start game 3", or "Finish" once the match is over. */
  nextLabel: string;
};

/** What Undo takes back, when that isn't a rally. */
const UNDO_LABELS: Partial<Record<RacquetEvent['type'], string>> = {
  'score.correct': 'Undo correction',
  'game.mercy': 'Undo win',
};

/** When the last game ended: at a rally, a red card, a correction or 7–0. */
const breakSince = (
  events: readonly RacquetEvent[],
  config: RacquetConfig
): number | null => {
  let since: number | null = null;
  reduceEach(events, config, (before, after, event) => {
    if (after.betweenGames && !before.betweenGames) since = event.ts;
  });
  return since;
};

/** The game-end bar's words, from the log: who won what, the standing, the
 *  score Undo goes back to and the next step. */
export function gameEndBoundary(
  events: readonly RacquetEvent[],
  reduce: Reduce,
  config: RacquetConfig,
  state: RacquetState,
  team: (side: SideId) => string
): GameEndBoundary {
  const unit = unitNoun(config);
  const title = boundaryTitle(state, config);
  const undoes = undone(events)?.event.type;
  const undoLabel = undoes && UNDO_LABELS[undoes];
  // These can give the game to the other side than the last rally did.
  const { a, b } = currentUnit(state);
  const ahead = a > b ? 'A' : b > a ? 'B' : null;
  const lastWinner =
    (undoLabel ? ahead : lastPointWinner(events)) ?? title.winner ?? 'A';
  const isOver = state.matchOver;
  const next = state.games.length + 1;
  const early = earlyEndUndo(events, state, reduce, config, lastWinner);
  return {
    lead: title.lead,
    winner: title.winner
      ? { side: title.winner, name: team(title.winner) }
      : null,
    detail: isOver
      ? state.endReason && state.endReason !== 'normal'
        ? `Recorded as a ${state.endReason}. Court taps are paused.`
        : `${completedGames(state)
            .map((g) => `${g.a}–${g.b}`)
            .join(
              ', '
            )}. Court taps are paused, so check the last rally before you finish.`
      : `${scoreLine(state, config, title.winner ?? 'A')}, ${standing(state, config, team)}. Court taps are paused until ${unit} ${next} starts, so a stray tap can’t score it.`,
    undoLabel: early?.label ?? undoLabel ?? 'Undo point',
    backTo: `Back to ${early ? early.backTo : undoTarget(events, reduce, config, lastWinner)}`,
    isMatchOver: isOver,
    breakSince: breakSince(events, config),
    nextLabel: isOver ? 'Finish' : `Start ${unit} ${next}`,
  };
}
