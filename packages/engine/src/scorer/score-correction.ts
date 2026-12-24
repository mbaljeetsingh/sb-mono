import { reduce } from '../sports/badminton/reducer';
import {
  type GameScore,
  isGameUnplayed,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
} from '../sports/racquet-shared';
import type { NewRacquetEvent } from './control-derive';

// A score set by hand: the correction form and "Reset this game". The event
// says what was typed, and the reducer works out what follows from it. Pure, so
// it's tested apart from the screens.

type Correction = Extract<RacquetEvent, { type: 'score.correct' }>;

/** What setting the score by hand does. */
export type ScoreChange = {
  /** The log as it goes on: without a correction that this one takes the place
   *  of. */
  log: RacquetEvent[];
  /** Comes after it; null when that log already has the score asked for. */
  event: NewRacquetEvent | null;
  /** The match then. */
  state: RacquetState;
};

const ZERO: GameScore = { a: 0, b: 0 };

/** A typed count: a whole number, never negative; junk reads as 0. */
export const toCount = (raw: string): number =>
  Math.max(0, Number.parseInt(raw, 10) || 0);

const ASIDES: ReadonlySet<RacquetEvent['type']> = new Set([
  'sides.swap',
  'timeout.start',
  'timeout.end',
  'suspension.start',
  'suspension.end',
] as const);
/** Leaves the score and the serve alone. */
const isAside = (event: RacquetEvent): boolean =>
  ASIDES.has(event.type) ||
  (event.type === 'penalty' && event.card === 'yellow');

/** The last correction, while nothing has been scored since, and the log
 *  without it. */
const lastTyped = (events: readonly RacquetEvent[]) => {
  const at = events.findLastIndex((event) => !isAside(event));
  const last = events[at];
  return last?.type === 'score.correct' && last.typedGames
    ? {
        games: last.typedGames,
        isReset: !!last.startsOver,
        rest: events.filter((_, i) => i !== at),
      }
    : null;
};

/** The games the form starts with: the score or, straight after a correction,
 *  what was typed. A slip can end the match early, and the games it leaves out
 *  are there to put it right. */
export const correctionGames = (
  events: readonly RacquetEvent[],
  config: RacquetConfig
): readonly GameScore[] =>
  lastTyped(events)?.games ?? reduce([...events], config).games;

const isSame = (one: readonly GameScore[], two: readonly GameScore[]) =>
  one.length === two.length &&
  one.every(({ a, b }, i) => a === two[i]!.a && b === two[i]!.b);

const noChange = (log: RacquetEvent[], config: RacquetConfig): ScoreChange => ({
  log,
  event: null,
  state: reduce(log, config),
});

const logged = (
  log: RacquetEvent[],
  config: RacquetConfig,
  event: Omit<Correction, 'id' | 'ts'>
) => ({
  log,
  event,
  state: reduce([...log, { ...event, id: '', ts: 0 }], config),
});

const change = (
  log: RacquetEvent[],
  config: RacquetConfig,
  typed: Pick<Correction, 'typedGames' | 'startsOver' | 'reason'>
): ScoreChange => {
  const type = 'score.correct' as const;
  const { event, state } = logged(log, config, {
    type,
    ...typed,
    games: [],
    gamesWon: ZERO,
  });
  const { games, gamesWon, points } = state;
  const isTennis = config.scoring === 'tennis';
  return {
    log,
    event: { ...event, games, gamesWon, ...(isTennis && { points }) },
    state,
  };
};

/**
 * The score with these games typed into the form. A correction straight after
 * another takes its place, so putting a slip right leaves nothing of it: not
 * the serve it moved, nor the game it closed. After a reset the match goes on
 * from 0–0, unless the score from before it is typed back.
 */
export const typeScore = (
  events: readonly RacquetEvent[],
  config: RacquetConfig,
  typed: GameScore[]
): ScoreChange => {
  const log = [...events];
  if (isSame(typed, correctionGames(events, config))) {
    return noChange(log, config);
  }
  const last = lastTyped(events);
  if (last && isSame(typed, reduce(last.rest, config).games)) {
    return noChange(last.rest, config);
  }
  if (last && !last.isReset) {
    return change(last.rest, config, { typedGames: typed });
  }
  return change(log, config, { typedGames: typed });
};

/** "Reset this game to 0–0": the game in play starts over or, between games,
 *  the one just finished. Under tennis scoring the last game listed is the
 *  whole set, so only the points go. */
export const resetGame = (
  events: readonly RacquetEvent[],
  config: RacquetConfig
): ScoreChange => {
  const reason = 'Reset current game';
  const log = [...events];
  const state = reduce(log, config);
  const { games, gamesWon, points } = state;
  if (config.scoring !== 'tennis') {
    if (isGameUnplayed(state)) return noChange(log, config);
    const typedGames = [...games.slice(0, -1), ZERO];
    return change(log, config, { typedGames, startsOver: true, reason });
  }
  if (state.betweenGames || state.matchOver || points.a + points.b === 0) {
    return noChange(log, config);
  }
  const type = 'score.correct' as const;
  return logged(log, config, { type, games, gamesWon, points: ZERO, reason });
};
