import {
  effectiveConfig,
  type GameScore,
  isGameUnplayed,
  isGameWon,
  isMatchTiebreakSet,
  matchWinner,
  other,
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

type Winner = SideId | null;

const leader = ({ a, b }: GameScore): Winner =>
  a > b ? 'A' : b > a ? 'B' : null;

const winsOf = (winners: readonly Winner[]): GameScore => ({
  a: winners.filter((side) => side === 'A').length,
  b: winners.filter((side) => side === 'B').length,
});

/** Who won each of `games`, to add up to `gamesWon`: whoever leads it, unless
 *  it was given by hand. */
const winnersOf = (
  games: readonly GameScore[],
  gamesWon: GameScore
): Winner[] => {
  const winners = games.map(leader);
  const missing = (side: SideId) => {
    const wins = winsOf(winners);
    return side === 'A' ? gamesWon.a - wins.a : gamesWon.b - wins.b;
  };
  for (const side of ['A', 'B'] as const) {
    const rival = other(side);
    for (let i = games.length - 1; i >= 0 && missing(side) > 0; i -= 1) {
      const isRivals = winners[i] === rival && missing(rival) < 0;
      if (winners[i] === null || isRivals) winners[i] = side;
    }
  }
  return winners;
};

/** Whether the last of `games` is won by the rules, after `wonBefore`. */
const isLastWon = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[],
  wonBefore: GameScore
): boolean => {
  const game = games[games.length - 1]!;
  // A match tiebreak is the deciding set, written 1–0.
  if (isMatchTiebreakSet(wonBefore, config)) return leader(game) !== null;
  // The game in play can be to a score of its own (classic squash).
  const isLive = games.length === state.games.length;
  const rules = isLive ? effectiveConfig(state, config) : config;
  return isGameWon(game, rules) !== null;
};

/** Whether the last game listed is over, as the match stands. */
const isLastOver = (state: RacquetState, config: RacquetConfig): boolean => {
  const { games, gamesWon } = state;
  if (state.betweenGames) return true;
  // A mistake can win the match with a game still in play.
  if (matchWinner(gamesWon, config)) return total(gamesWon) >= games.length;
  // Older corrections left a finished game in play, its win counted.
  const leaders = games.map(leader);
  return (
    isLastWon(state, config, games, winsOf(leaders.slice(0, -1))) &&
    total(gamesWon) >= total(winsOf(leaders))
  );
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

/** What follows from the scores once they're `games`: a game edited goes to
 *  whoever leads it now, and the others keep their winner. */
const standingAt = (
  state: RacquetState,
  config: RacquetConfig,
  games: readonly GameScore[]
): { gamesWon: GameScore; isOver: boolean } => {
  const { gamesWon } = state;
  const were = isLastOver(state, config)
    ? state.games
    : state.games.slice(0, -1);
  const winners = winnersOf(were, gamesWon);
  // The rest were won in games that aren't listed: a match can be scored
  // from its second game on.
  const unlisted = less(gamesWon, winsOf(winners));

  const played = isLastUnplayed(state, games) ? games.slice(0, -1) : games;
  const isAsItWas = (i: number) => isSame(played[i], state.games[i]);
  const winnersNow = played.map((game, i) =>
    i < were.length && isAsItWas(i) ? winners[i]! : leader(game)
  );
  const wonBefore = plus(unlisted, winsOf(winnersNow.slice(0, -1)));

  // A game is over once the next one is under way, whatever its score. The
  // last one goes by the rules, unless it's left alone: then it stays as it
  // was, but for a match that a mistake had ended.
  const last = played.length - 1;
  const isWon = () => isLastWon(state, config, played, wonBefore);
  const isOver = isAsItWas(last)
    ? last < were.length || (!!matchWinner(gamesWon, config) && isWon())
    : isWon();
  const won = isOver ? plus(unlisted, winsOf(winnersNow)) : wonBefore;
  return {
    gamesWon: {
      a: Math.min(won.a, config.gamesToWin),
      b: Math.min(won.b, config.gamesToWin),
    },
    isOver,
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
    : standingAt(state, config, games).gamesWon;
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
  { games, gamesWon }: CorrectedScore,
  index: number
) => {
  const isByScore =
    config.scoring === 'tennis' || config.serveRule === 'alternate';
  const winners = winnersOf(games.slice(0, index), gamesWon);
  const serverSide =
    index === 0
      ? state.matchInitialServer
      : (winners[index - 1] ?? state.servingSide);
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
  const isToBegin = isLastUnplayed(state, games);
  // The games won can be typed too: the last game is played on in when it's
  // left out of them, and one that was over stays so while it's counted.
  const byScores = standingAt(state, config, games);
  const given = total(gamesWon) - total(byScores.gamesWon);
  const isOver = byScores.isOver
    ? given >= 0
    : given > 0 && isLastOver(state, config);
  const opensGame = !isMatchOver && (isToBegin || isOver);
  const isBetweenGames = opensGame && !isToBegin;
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
      ? opening(state, config, score, isToBegin ? last : last + 1)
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
  const { gamesWon } = standingAt(state, config, games);
  return {
    type: 'score.correct',
    games,
    gamesWon,
    ...opening(state, config, { games, gamesWon }, last),
    reason,
  };
};
