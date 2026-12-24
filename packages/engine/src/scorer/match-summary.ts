import { getPreset } from '../registry';
import { isTypedLog } from './typed-result';
import type {
  RacquetConfig,
  RacquetEvent,
  RacquetState,
} from '../sports/racquet-shared';

// Compact per-match summaries (status + scoreline) for list and card contexts:
// the match history rows and the web landing page's recent-match card.
// Pure: the caller fetches the rows and events itself.

export type MatchStatus = 'ready' | 'live' | 'final';

export type MatchSummary = {
  status: MatchStatus;
  /** Live multi-game: "1–0 · 14–11" (games won · current game); final
   *  multi-game: "2–0"; single-game: just the points. Null when there is
   *  nothing worth printing. */
  scoreline: string | null;
  winner: 'A' | 'B' | null;
  /** Finished games each side has won: what a club's table counts, ended
   *  or not. */
  gamesWon: { a: number; b: number };
  /** The finished games' scores, in order (sets' games in tennis). */
  games: { a: number; b: number }[];
  /** Typed in after the game (Add result): its score can be fixed by typing
   *  it again, as no rallies make it. */
  isTyped?: true;
};

/** The scores of the games already won: the first ones, as many as were
 *  won (the last game of a match still on, or stopped, is unfinished). One
 *  corrected to a level score was won by nobody. */
const finishedGames = (
  state: Pick<RacquetState, 'games' | 'gamesWon'>
): { a: number; b: number }[] =>
  state.games
    .filter((g) => g.a !== g.b)
    .slice(0, state.gamesWon.a + state.gamesWon.b)
    .map((g) => ({ a: g.a, b: g.b }));

const NO_GAMES = { a: 0, b: 0 } as const;

export type SummaryInput = {
  id: string;
  sport_preset: string;
  config: { gamesToWin?: number } | null;
  /** Needed to reduce the log, not just to describe it: side-out pickleball
   *  scores differently in singles and doubles. Callers must select it. */
  is_doubles?: boolean | null;
  ended_at?: string | null;
};

/**
 * One definition of "has this match actually started", shared by every
 * surface that badges a match. Opening /control seeds a `match.start` event,
 * so a non-empty log is not the same question: a match nobody has scored a
 * rally in is still `ready`.
 */
export const matchStatusFrom = (
  state: Pick<RacquetState, 'matchOver' | 'games' | 'gamesWon'>,
  endedAt?: string | null
): MatchStatus => {
  if (state.matchOver || endedAt) return 'final';
  const played =
    state.games.some((g) => g.a > 0 || g.b > 0) ||
    state.gamesWon.a > 0 ||
    state.gamesWon.b > 0;
  return played ? 'live' : 'ready';
};

const summarize = (
  state: RacquetState,
  config: RacquetConfig,
  endedAt: string | null | undefined
): MatchSummary => {
  const status = matchStatusFrom(state, endedAt);
  const current = state.games[state.games.length - 1] ?? { a: 0, b: 0 };
  const multiGame = config.gamesToWin > 1;
  if (status === 'final') {
    // A walkover before the first rally ends the match with every game 0–0.
    // Printing that claims a nil-nil result nobody played, so let the winner
    // carry the row. A walkover mid-match keeps its real partial score.
    const played = state.games.some((g) => g.a > 0 || g.b > 0);
    return {
      status,
      scoreline: played
        ? multiGame
          ? `${state.gamesWon.a}–${state.gamesWon.b}`
          : `${current.a}–${current.b}`
        : null,
      winner: state.winner,
      gamesWon: { ...state.gamesWon },
      games: finishedGames(state),
    };
  }
  // 0–0 is not a result; every consumer treats a null scoreline as "nothing
  // to show".
  if (status === 'ready') {
    return {
      status,
      scoreline: null,
      winner: null,
      gamesWon: { ...NO_GAMES },
      games: [],
    };
  }
  return {
    status,
    scoreline: multiGame
      ? `${state.gamesWon.a}–${state.gamesWon.b} · ${current.a}–${current.b}`
      : `${current.a}–${current.b}`,
    winner: null,
    gamesWon: { ...state.gamesWon },
    games: finishedGames(state),
  };
};

const byId = (a: RacquetEvent, b: RacquetEvent) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/**
 * What a history row shows for a match: nothing for one not started yet,
 * except on air, where a stream is showing it and it reads LIVE 0–0.
 */
export const shownSummary = (
  summary: MatchSummary | undefined,
  isOnAir = false
): MatchSummary | null => {
  if (!summary) return null;
  if (summary.status !== 'ready') return summary;
  return isOnAir
    ? {
        status: 'live',
        scoreline: '0–0',
        winner: null,
        gamesWon: { ...NO_GAMES },
        games: [],
      }
    : null;
};

/** Reduce one match's event log (any order) to its summary. */
export function summarizeMatch(
  match: SummaryInput,
  events: readonly RacquetEvent[]
): MatchSummary {
  if (!events.length) {
    return {
      status: match.ended_at ? 'final' : 'ready',
      scoreline: null,
      winner: null,
      gamesWon: { ...NO_GAMES },
      games: [],
    };
  }
  const preset = getPreset(match.sport_preset);
  const config: RacquetConfig = {
    ...preset.config,
    gamesToWin: match.config?.gamesToWin ?? preset.config.gamesToWin,
    doubles: match.is_doubles ?? false,
  };
  const sorted = [...events].sort(byId);
  const summary = summarize(
    preset.reducer(sorted, config),
    config,
    match.ended_at
  );
  return isTypedLog(sorted) ? { ...summary, isTyped: true } : summary;
}
