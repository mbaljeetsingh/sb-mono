// What Chair says around the score: the board's title and line under it, the
// earlier games, and which team stands at which end. Pure, so the TV board
// and the bug agree and the wording is tested.

import { type RacquetConfig, type RacquetState, unitNoun } from '@sb/engine';
import { formatLineOf, type ThemeState } from '../../theme-state';
import type { SideKey } from '../../types';

export type GameResult = { n: number; a: number; b: number; isLive: boolean };

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The team at the near end (left on the board), then the far one. */
export const endsOf = (state: RacquetState): [SideKey, SideKey] =>
  state.sidesSwapped ? ['b', 'a'] : ['a', 'b'];

/** The game the flip cards show: the one in play, or between games and at
 *  the end, the one just finished. */
const onCards = (state: RacquetState) => state.games.length;

/**
 * Earlier games beside the cards. Rally and side-out scoring: every game but
 * the one on the cards. Tennis and padel: every set including the one in
 * play, since the cards hold the point score.
 */
export function earlierGames(
  state: RacquetState,
  config: RacquetConfig
): GameResult[] {
  const isTennis = config.scoring === 'tennis';
  const games = isTennis ? state.games : state.games.slice(0, -1);
  return games.map((g, i) => ({
    n: i + 1,
    a: g.a,
    b: g.b,
    isLive:
      isTennis &&
      i === state.games.length - 1 &&
      !state.matchOver &&
      !state.betweenGames,
  }));
}

/** The flip card's value for a side. Tennis at match end has no point
 *  score left to show, so the cards show sets won. */
export const cardValue = (
  t: ThemeState,
  state: RacquetState,
  config: RacquetConfig,
  side: SideKey
): string =>
  config.scoring === 'tennis' && state.matchOver
    ? String(state.gamesWon[side])
    : t.sides[side].score;

const pair = (g: { a: number; b: number }, ends: [SideKey, SideKey]) =>
  `${g[ends[0]]}–${g[ends[1]]}`;

/** The board's centre: "Game 2" over "Game 1 went 18–21". Scores read in
 *  board order, left team first. */
export function headline(
  t: ThemeState,
  state: RacquetState,
  config: RacquetConfig
): { title: string; detail: string } {
  const unit = capital(unitNoun(config));
  const ends = endsOf(state);
  const n = onCards(state);
  const current = state.games[n - 1] ?? { a: 0, b: 0 };
  if (state.matchOver) {
    const winner = state.winner === 'A' ? 'a' : 'b';
    const { players } = t.sides[winner];
    const name = players.map((p) => p.name).join(' / ');
    return {
      title: 'Final',
      detail: t.endReason
        ? `${name} ${t.endReason}`
        : `${name} ${players.length > 1 ? 'win' : 'wins'} ${pair(state.gamesWon, ends)}`,
    };
  }
  if (config.scoring === 'tennis') {
    return { title: `${unit} ${n}`, detail: `Games ${pair(current, ends)}` };
  }
  if (state.betweenGames) {
    return {
      title: `${unit} ${n}`,
      detail: `${unit} ${n} went ${pair(current, ends)}`,
    };
  }
  const previous = state.games[n - 2];
  return {
    title: `${unit} ${n}`,
    detail: previous
      ? `${unit} ${n - 1} went ${pair(previous, ends)}`
      : formatLineOf(config),
  };
}
