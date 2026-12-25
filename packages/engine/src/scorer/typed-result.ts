import { getPreset } from '../registry';
import {
  type GameScore,
  isGameWon,
  type RacquetConfig,
  type SideId,
} from '../sports/racquet-shared';

// A result typed in after the game (a club's Add result): the final score of
// each game, checked against the format before it is saved as a match. The
// engine's score correction stores whatever it is given, so this is the
// check. Rally and side-out formats only: a tennis-style set score needs its
// own sheet.

export type TypedResult =
  | {
      ok: true;
      games: GameScore[];
      gamesWon: GameScore;
      /** Null when play stopped before anyone won the match. */
      winner: SideId | null;
    }
  | { ok: false; reason: string };

/** Formats whose result can be typed as a list of game scores. */
export const canTypeResult = (cfg: Pick<RacquetConfig, 'scoring'>): boolean =>
  cfg.scoring !== 'tennis';

/** The preset's rules with the match's length. */
export const typedResultConfig = (
  presetId: string,
  gamesToWin: number
): RacquetConfig => ({ ...getPreset(presetId).config, gamesToWin });

/** Table tennis: many clubs end a game at 7–0. It's a house rule, so it only
 *  lets a score be typed in: the formats don't have it, and a game scored live
 *  plays on. */
const isSevenNil = ({ a, b }: GameScore, cfg: RacquetConfig): boolean =>
  cfg.sport === 'table-tennis' && Math.max(a, b) === 7 && Math.min(a, b) === 0;

/**
 * The winner of a game that ended on its last point: won, and not already
 * won one point earlier. 21–15 is final; 25–3 is not (the game ended at
 * 21–3); 30–29 is (the cap), and so is 7–0 in table tennis.
 */
export function finalGameWinner(
  game: GameScore,
  cfg: RacquetConfig
): SideId | null {
  if (![game.a, game.b].every((n) => Number.isInteger(n) && n >= 0)) {
    return null;
  }
  if (isSevenNil(game, cfg)) return game.a > game.b ? 'A' : 'B';
  const winner = isGameWon(game, cfg);
  if (!winner) return null;
  const before =
    winner === 'A'
      ? { a: game.a - 1, b: game.b }
      : { a: game.a, b: game.b - 1 };
  // Classic squash: at 8–all the receiver may "set two" and play to 10, so
  // 10–8 is a finished game though 9–8 would have been too.
  const at = cfg.setChoiceAt;
  const isSetTwo =
    !!at &&
    Math.max(game.a, game.b) === at + 2 &&
    Math.min(game.a, game.b) === at;
  return isGameWon(before, cfg) && !isSetTwo ? null : winner;
}

/** A log that is a typed-in result (Add result): its score came in as one
 *  correction, not rallies, so it can't be played on from the court. */
export const isTypedLog = (events: readonly { type: string }[]): boolean =>
  events.some(
    (event) =>
      event.type === 'score.correct' &&
      (event as { reason?: unknown }).reason === 'typed'
  );

/** Check a typed result game by game; no game may follow the one that
 *  decided the match. The match must be decided by the last game, unless
 *  `isStopAllowed`: a club records the games played, even when they stopped
 *  short of a best of 3. */
export function checkTypedResult(
  games: readonly GameScore[],
  cfg: RacquetConfig,
  { isStopAllowed = false }: { isStopAllowed?: boolean } = {}
): TypedResult {
  if (!canTypeResult(cfg)) {
    return { ok: false, reason: 'This format is scored live, not typed in.' };
  }
  if (!games.length) return { ok: false, reason: 'Enter the score.' };
  const gamesWon: GameScore = { a: 0, b: 0 };
  let winner: SideId | null = null;
  for (const [index, game] of games.entries()) {
    const label = games.length > 1 ? `Game ${index + 1}: ` : '';
    if (winner) {
      return {
        ok: false,
        reason: `${label}the match was already won.`,
      };
    }
    const gameWinner = finalGameWinner(game, cfg);
    if (!gameWinner) {
      return {
        ok: false,
        reason: `${label}${game.a}–${game.b} isn't a finished game to ${cfg.pointsPerGame}.`,
      };
    }
    if (gameWinner === 'A') gamesWon.a += 1;
    else gamesWon.b += 1;
    if (gamesWon.a >= cfg.gamesToWin) winner = 'A';
    else if (gamesWon.b >= cfg.gamesToWin) winner = 'B';
  }
  if (!winner && !isStopAllowed) {
    return {
      ok: false,
      reason: `Nobody has won ${cfg.gamesToWin} games yet.`,
    };
  }
  return { ok: true, games: [...games], gamesWon, winner };
}
