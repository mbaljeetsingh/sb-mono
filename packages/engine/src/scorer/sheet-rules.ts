import { getPreset, presetsForSport } from '../registry';
import type {
  RacquetState,
  ScoringMode,
  SideId,
} from '../sports/racquet-shared';

// The rules and words behind the scorer's sheets (format, match events) and the
// result title. Pure, so they're tested apart from the screens.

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
