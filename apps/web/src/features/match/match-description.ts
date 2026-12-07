import { type RacquetConfig, type RacquetState, unitNoun } from '@sb/engine';
import { SPORTS, type SportId } from '@/lib/sports';

/** "Badminton doubles, best of 3 games." */
export function matchDescription(
  sport: SportId,
  isDoubles: boolean,
  config: RacquetConfig
): string {
  const unit = unitNoun(config);
  const label = SPORTS.find((s) => s.id === sport)?.label ?? 'Match';
  const length =
    config.gamesToWin <= 1
      ? `one ${unit}`
      : `best of ${config.gamesToWin * 2 - 1} ${unit}s`;
  return `${label} ${isDoubles ? 'doubles' : 'singles'}, ${length}.`;
}

/** "Game 2 at 14–12." while live; empty before the first point and after. */
export function standingLine(state: RacquetState, config: RacquetConfig) {
  const game = state.games.at(-1);
  if (!game || state.matchOver || (game.a === 0 && game.b === 0)) return '';
  const word = unitNoun(config) === 'set' ? 'Set' : 'Game';
  return `${word} ${state.games.length} at ${game.a}–${game.b}.`;
}
