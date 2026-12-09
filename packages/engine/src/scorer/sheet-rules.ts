import { getPreset, presetsForSport } from '../registry';
import type {
  GameScore,
  RacquetState,
  ScoringMode,
  SideId,
} from '../sports/racquet-shared';

// The rules and words behind the scorer's sheets (format, score correction,
// match events) and the result title. Pure, so the web app and the Expo app
// apply the same limits and say the same thing.

// ── Format sheet ────────────────────────────────────────────────────────────

/** The longest match the format sheet offers: best of 11. */
export const MAX_GAMES_TO_WIN = 6;

export const clampGamesToWin = (n: number): number =>
  Math.min(MAX_GAMES_TO_WIN, Math.max(1, Math.round(n)));

/**
 * The presets the format sheet offers for a match's sport. Once play has
 * started (`scoringLockedTo`), only presets with the same scoring mode:
 * switching mode would rescore every rally.
 */
export const formatOptions = (
  preset: string,
  scoringLockedTo?: ScoringMode
) => {
  const all = presetsForSport(getPreset(preset).sport);
  const options = scoringLockedTo
    ? all.filter((p) => p.config.scoring === scoringLockedTo)
    : all;
  return { all, options, isFiltered: options.length < all.length };
};

/** The "Best of N" a length toggle shows: the current length, or best of 3
 *  when the match is a single game. */
export const bestOfFor = (gamesToWin: number): number =>
  gamesToWin >= 2 ? gamesToWin * 2 - 1 : 3;

// ── Score correction ────────────────────────────────────────────────────────

/** One row of the correction form, as typed. */
export type CorrectionCells = { a: string; b: string };

/** A typed count: a whole number, never negative; junk reads as 0. */
export const toCount = (raw: string): number =>
  Math.max(0, Number.parseInt(raw, 10) || 0);

/**
 * The score.correct payload from the form: games with no points dropped,
 * games won capped at what the format allows.
 */
export const correctionFrom = (
  rows: readonly CorrectionCells[],
  won: CorrectionCells,
  gamesToWin: number
): { games: GameScore[]; gamesWon: GameScore } => {
  const cap = (raw: string) => Math.min(toCount(raw), gamesToWin);
  return {
    games: rows
      .map((r) => ({ a: toCount(r.a), b: toCount(r.b) }))
      .filter((g) => g.a > 0 || g.b > 0),
    gamesWon: { a: cap(won.a), b: cap(won.b) },
  };
};

/** The form's starting cells: the score as it stands. */
export const correctionCells = (games: readonly GameScore[]) =>
  games.map((g) => ({ a: String(g.a), b: String(g.b) }));

// ── Match events sheet ──────────────────────────────────────────────────────

export type PenaltyCard = 'yellow' | 'red' | 'black';

/** A side's name as the sheets show it, "Team A" when unnamed. */
export const sideName = (
  names: { a: string; b: string },
  side: SideId
): string => (side === 'A' ? names.a : names.b) || `Team ${side}`;

/** What the second tap on a red or black card will do. */
export const cardConfirmLabel = (
  card: Exclude<PenaltyCard, 'yellow'>,
  side: SideId,
  names: { a: string; b: string }
): string =>
  card === 'red'
    ? `Tap again: point to ${sideName(names, side === 'A' ? 'B' : 'A')}`
    : `Tap again: ${sideName(names, side)} disqualified`;

export const RESET_GAME_CONFIRM = 'Tap again: this game goes back to 0–0';
export const RESET_MATCH_CONFIRM = 'Tap again: every point is cleared';

// ── Result ──────────────────────────────────────────────────────────────────

const END_REASONS = {
  walkover: 'walkover',
  retirement: 'retired',
  default: 'disqualified',
} as const;

/** How a match ended when not on points ("Ravi retired."), or ''. */
export const endReasonText = (
  state: Pick<RacquetState, 'winner' | 'endReason'>,
  team: (side: SideId) => string
): string => {
  const reason = state.endReason;
  if (!reason || reason === 'normal') return '';
  if (reason === 'walkover') return 'By walkover.';
  const loser = state.winner === 'A' ? 'B' : 'A';
  return `${team(loser)} ${END_REASONS[reason]}.`;
};

/** "win" for a pair ("Arjun / Ravi win"), "wins" for one name. */
export const winVerb = (teamName: string): 'win' | 'wins' =>
  teamName.includes('/') ? 'win' : 'wins';
