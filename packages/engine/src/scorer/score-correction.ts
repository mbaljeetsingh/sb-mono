import {
  effectiveConfig,
  type GameScore,
  isGameUnplayed,
  isGameWon,
  isMatchTiebreakSet,
  matchWinner,
  type RacquetConfig,
  type RacquetState,
} from '../sports/racquet-shared';
import type { NewRacquetEvent } from './control-derive';

// A score set by hand: the correction form, "Reset this game", and the
// score.correct event both log. Pure, so it's tested apart from the screens.

/** One row of the correction form, as typed. */
export type CorrectionCells = { a: string; b: string };

/** The score a correction asks for. */
export type CorrectedScore = { games: GameScore[]; gamesWon: GameScore };

const ZERO: GameScore = { a: 0, b: 0 };
const total = (score: GameScore) => score.a + score.b;
const isSame = (x: GameScore | undefined, y: GameScore | undefined) =>
  x?.a === y?.a && x?.b === y?.b;
const plus = (x: GameScore, y: GameScore): GameScore => ({
  a: x.a + y.a,
  b: x.b + y.b,
});
/** What's left of `x`, never below zero. */
const less = (x: GameScore, y: GameScore): GameScore => ({
  a: Math.max(x.a - y.a, 0),
  b: Math.max(x.b - y.b, 0),
});

/** A typed count: a whole number, never negative; junk reads as 0. */
export const toCount = (raw: string): number =>
  Math.max(0, Number.parseInt(raw, 10) || 0);

/** The form's starting cells: the score as it stands. */
export const correctionCells = (
  games: readonly GameScore[]
): CorrectionCells[] => games.map((g) => ({ a: String(g.a), b: String(g.b) }));

/** How many of `games` each side leads. */
const winsIn = (games: readonly GameScore[]): GameScore => ({
  a: games.filter((game) => game.a > game.b).length,
  b: games.filter((game) => game.b > game.a).length,
});

/** Whether the last of `games` is over by the rules, with `unlisted` games won
 *  besides (`unlistedWins`). */
const isLastOver = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[],
  unlisted: GameScore
): boolean => {
  const last = games.length - 1;
  const game = games[last]!;
  // A match tiebreak is the deciding set, written 1–0.
  const wonBefore = plus(unlisted, winsIn(games.slice(0, last)));
  if (isMatchTiebreakSet(wonBefore, config)) return game.a !== game.b;
  // The game in play can be to a score of its own (classic squash).
  const isLive = last === state.games.length - 1;
  const rules = isLive ? effectiveConfig(state, config) : config;
  return isGameWon(game, rules) !== null;
};

/** The games won that the score doesn't list: a match can be scored from its
 *  second game on. */
const unlistedWins = (
  state: RacquetState,
  config: RacquetConfig
): GameScore => {
  const { games, gamesWon } = state;
  const unlisted = less(gamesWon, winsIn(games));
  // The last game listed counts unless it's still in play.
  const isOver =
    matchWinner(gamesWon, config) !== null ||
    isLastOver(state, config, games, unlisted);
  return isOver ? unlisted : less(gamesWon, winsIn(games.slice(0, -1)));
};

/** Whether the last of `games` is still to begin. One that was at 0–0 already
 *  can be under way: side-out scores nothing for a lost serve, and a tennis
 *  set nothing until its first game is won. */
const isLastUnplayed = (
  state: RacquetState,
  games: readonly GameScore[]
): boolean => {
  const last = games.length - 1;
  return (
    total(games[last]!) === 0 &&
    (isGameUnplayed(state) || !isSame(state.games[last], ZERO))
  );
};

/** The games won once `games` is the score. */
const gamesWonFor = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[]
): GameScore => {
  const isAsItWas = (game: GameScore | undefined, i: number) =>
    isSame(game, state.games[i]);
  if (games.every(isAsItWas)) return state.gamesWon;
  // A game is over once the next one is under way, whatever its score. That
  // leaves the last one played: over as it was or, once edited, by the rules.
  const played = isLastUnplayed(state, games) ? games.slice(0, -1) : games;
  const last = played.length - 1;
  const wasLeft = last < state.games.length - 1;
  const unlisted = unlistedWins(state, config);
  const isOver =
    (wasLeft && isAsItWas(played[last], last)) ||
    isLastOver(state, config, played, unlisted);
  const won = plus(unlisted, winsIn(isOver ? played : played.slice(0, -1)));
  return {
    a: Math.min(won.a, config.gamesToWin),
    b: Math.min(won.b, config.gamesToWin),
  };
};

/** The score the form asks for. The games won follow the scores typed, until
 *  they're typed themselves. */
export const correctionFrom = (
  state: RacquetState,
  config: RacquetConfig,
  rows: readonly CorrectionCells[],
  won: CorrectionCells | null
): CorrectedScore => {
  const games = rows.map((row) => ({ a: toCount(row.a), b: toCount(row.b) }));
  const cap = (raw: string) => Math.min(toCount(raw), config.gamesToWin);
  const gamesWon = won
    ? { a: cap(won.a), b: cap(won.b) }
    : gamesWonFor(state, config, games);
  // A last game at 0–0 goes when the one before turns out not to be over, or
  // to have won the match.
  const last = games.length - 1;
  const isBackAGame =
    !isSame(games[last - 1], state.games[last - 1]) &&
    total(gamesWon) < total(state.gamesWon);
  const isUnneeded =
    last > 0 &&
    total(games[last]!) === 0 &&
    (isBackAGame || matchWinner(gamesWon, config) !== null);
  return { games: isUnneeded ? games.slice(0, -1) : games, gamesWon };
};

/** Says that the next rally opens a game, and who serves it where the score
 *  doesn't decide that: the winner of the game before. */
const opening = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[],
  index: number
) => {
  const isByScore =
    config.scoring === 'tennis' || config.serveRule === 'alternate';
  const { a, b } = games[index - 1] ?? ZERO;
  const winnerBefore = a > b ? 'A' : b > a ? 'B' : state.servingSide;
  const serverSide = index === 0 ? state.matchInitialServer : winnerBefore;
  return { opensGame: true, ...(!isByScore && { serverSide }) };
};

/** The event for a score set by hand. Two things don't show in the scores, so
 *  it says them: whether the next rally opens a game, and who serves it. */
export const correctionEvent = (
  state: RacquetState,
  config: RacquetConfig,
  score: CorrectedScore
): NewRacquetEvent => {
  const { games, gamesWon } = score;
  const last = games.length - 1;
  const isMatchOver = matchWinner(gamesWon, config) !== null;
  // A last game that's over is played on in when it's left out of those won.
  const isBetweenGames =
    !isMatchOver &&
    isLastOver(state, config, games, unlistedWins(state, config)) &&
    total(gamesWon) >= total(winsIn(games));
  const opensGame =
    isBetweenGames || (!isMatchOver && isLastUnplayed(state, games));
  // The sheet edits games and sets: the points stay with the game in play.
  const isSameGame =
    games.length === state.games.length &&
    !isBetweenGames &&
    isMatchOver === (matchWinner(state.gamesWon, config) !== null);
  return {
    type: 'score.correct',
    games,
    gamesWon,
    ...(config.scoring === 'tennis' && {
      points: isSameGame ? state.points : ZERO,
    }),
    ...(opensGame
      ? opening(state, config, games, isBetweenGames ? last + 1 : last)
      : { opensGame }),
  };
};

/** "Reset this game to 0–0": the game in play starts over or, between games,
 *  the one just finished, its win taken back. Under tennis scoring the last
 *  game listed is the whole set, so only the points go. */
export const resetGameEvent = (
  state: RacquetState,
  config: RacquetConfig
): NewRacquetEvent => {
  const reason = 'Reset current game';
  if (config.scoring === 'tennis') {
    const asItIs = correctionEvent(state, config, state);
    return { ...asItIs, points: ZERO, reason } as NewRacquetEvent;
  }
  const last = state.games.length - 1;
  const games = [...state.games.slice(0, last), ZERO];
  return {
    type: 'score.correct',
    games,
    gamesWon: gamesWonFor(state, config, games),
    ...opening(state, config, games, last),
    reason,
  };
};
