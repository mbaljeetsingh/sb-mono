import {
  type RacquetConfig,
  type RacquetState,
  unitNoun,
} from '../sports/racquet-shared';

// The match in a line, for headings and sheets on every surface. The sport's
// label comes from the app, which owns how a sport is named.

/** "Badminton doubles, best of 3 games." */
export function matchDescription(
  sportLabel: string,
  isDoubles: boolean,
  config: RacquetConfig
): string {
  const unit = unitNoun(config);
  const length =
    config.gamesToWin <= 1
      ? `one ${unit}`
      : `best of ${config.gamesToWin * 2 - 1} ${unit}s`;
  return `${sportLabel} ${isDoubles ? 'doubles' : 'singles'}, ${length}.`;
}

/** "Game 2 at 14–12." while live; empty before the first point and after. */
export function standingLine(state: RacquetState, config: RacquetConfig) {
  const game = state.games.at(-1);
  if (!game || state.matchOver || (game.a === 0 && game.b === 0)) return '';
  const word = unitNoun(config) === 'set' ? 'Set' : 'Game';
  return `${word} ${state.games.length} at ${game.a}–${game.b}.`;
}
