import {
  effectiveConfig,
  type GameScore,
  isGameUnplayed,
  isGameWon,
  matchWinner,
  type RacquetConfig,
  type RacquetState,
  type SideId,
} from '../sports/racquet-shared';
import type { NewRacquetEvent } from './control-derive';

// A score set by hand: the correction form, "Reset this game", and the
// score.correct event both log. Pure, so it's tested apart from the screens.

/** One row of the correction form, as typed. */
export type CorrectionCells = { a: string; b: string };

/** The score a correction asks for. */
export type CorrectedScore = { games: GameScore[]; gamesWon: GameScore };

const ZERO: GameScore = { a: 0, b: 0 };
const key = (side: SideId) => (side === 'A' ? 'a' : 'b');
const total = (score: GameScore) => score.a + score.b;
const isSame = (x: GameScore | undefined, y: GameScore | undefined) =>
  x?.a === y?.a && x?.b === y?.b;

/** A typed count: a whole number, never negative; junk reads as 0. */
export const toCount = (raw: string): number =>
  Math.max(0, Number.parseInt(raw, 10) || 0);

/** The form's starting cells: the score as it stands. */
export const correctionCells = (
  games: readonly GameScore[]
): CorrectionCells[] => games.map((g) => ({ a: String(g.a), b: String(g.b) }));

const leader = (game: GameScore): SideId | null =>
  game.a === game.b ? null : game.a > game.b ? 'A' : 'B';

/** Who won the game at `index` by the rules, or null while it isn't over. */
const winnerAt = (
  state: RacquetState,
  config: RacquetConfig,
  game: GameScore,
  index: number
): SideId | null => {
  // A match tiebreak is the deciding set, written 1–0.
  if (config.matchTiebreak && index === 2 * config.gamesToWin - 2) {
    return leader(game);
  }
  // The game in play can be to a score of its own (classic squash).
  const isLive = index === state.games.length - 1;
  return isGameWon(game, isLive ? effectiveConfig(state, config) : config);
};

/** Whether the last game listed is over, and among the games won: more can be
 *  won than are listed, when a match is scored from its second game on. */
const isLastOver = (
  state: RacquetState,
  config: RacquetConfig,
  { games, gamesWon }: CorrectedScore
): boolean => {
  const winners = games.map((game, i) => winnerAt(state, config, game, i));
  return (
    !!winners[winners.length - 1] &&
    total(gamesWon) >= winners.filter(Boolean).length
  );
};

/** The games won once `games` is the score: as they stand, moved by each
 *  game whose winner changes. */
const gamesWonFor = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[]
): GameScore => {
  const won = { ...state.gamesWon };
  const live = state.games.length - 1;
  games.forEach((game, i) => {
    const before = state.games[i];
    if (isSame(game, before)) return;
    const wasOver = i < live || isLastOver(state, config, state);
    const was = before && wasOver ? leader(before) : null;
    // Whatever its score, a game is over once the next one is under way.
    const isLeft = total(games[i + 1] ?? ZERO) > 0;
    const now =
      winnerAt(state, config, game, i) ?? (isLeft ? leader(game) : null);
    if (was) won[key(was)] -= 1;
    if (now) won[key(now)] += 1;
  });
  const cap = (n: number) => Math.min(Math.max(n, 0), config.gamesToWin);
  return { a: cap(won.a), b: cap(won.b) };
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
  const winnerBefore = index > 0 ? leader(games[index - 1]!) : null;
  const serverSide =
    index === 0
      ? state.matchInitialServer
      : (winnerBefore ?? state.servingSide);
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
  const isBetweenGames = !isMatchOver && isLastOver(state, config, score);
  // At 0–0 a game can be under way: side-out scores nothing for a lost
  // serve, and a tennis set has none until its first game is won.
  const isUnderWay =
    last === state.games.length - 1 &&
    total(state.games[last]!) === 0 &&
    !isGameUnplayed(state);
  const opensGame =
    isBetweenGames ||
    (!isMatchOver && total(games[last]!) === 0 && !isUnderWay);
  return {
    type: 'score.correct',
    games,
    gamesWon,
    // The sheet edits games and sets: the points of the game in play stay.
    ...(config.scoring === 'tennis' && {
      points: isBetweenGames ? ZERO : state.points,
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
