// Shared per-theme derivations. Every theme needs the same handful of lookups
// (split team names into players + flag the active server, card counts, the
// big numeral, which chip a side wears), so the math lives here as pure
// functions and the themes focus on layout. `useThemeState` is the memoised
// React binding; everything in this file is framework-free.

import {
  formatHeadline,
  pointLabel,
  type RacquetConfig,
  type RacquetState,
  slotInCourt,
  unitNoun,
} from '@sb/engine';
import type { Players, SideKey, ThemeMeta, ThemeProps } from './types';

export const SIDES = ['a', 'b'] as const satisfies readonly SideKey[];

export type Player = {
  name: string;
  /** True when this player is the active server right now. */
  isServer: boolean;
  /** True when this player's partner is serving (used for dim styling).
   *  Always false in singles and after match-over. */
  isPartner: boolean;
};

export type Cards = { yellow: number; red: number; black: number };

const NO_CARDS: Cards = { yellow: 0, red: 0, black: 0 };

/**
 * CSS var lookup for team color. Centralized so themes don't repeat the
 * "side === 'a' ? var(--color-team-a) : var(--color-team-b)" ternary.
 */
export const teamColor = (side: SideKey | 'A' | 'B'): string =>
  side === 'a' || side === 'A' ? 'var(--color-team-a)' : 'var(--color-team-b)';

/**
 * A side's partner names, in slot order.
 *
 * Partner order comes from `players` when the caller supplies it, and only
 * falls back to splitting the joined team name otherwise. The split used to be
 * the only source, which made the display depend on `team_name_a` staying in
 * lockstep with `players`. It didn't: /control's partner swap rewrote
 * `players` alone, so every theme placed the serve highlight on the wrong
 * partner for the rest of the match — and matches scored before that was
 * fixed still carry the stale name. Reading `players` first makes those render
 * correctly with no data repair.
 */
export const partnersOf = (
  side: SideKey,
  teamNames: { a: string; b: string },
  players?: Players
): string[] => {
  const split = teamNames[side]
    .split(' / ')
    .map((s) => s.trim())
    .filter(Boolean);

  // Only take over when the stored name is itself a joined pair (or blank). A
  // team the operator deliberately named — "Indonesia" — must keep showing
  // that, not get expanded into its two players. So `players` decides the
  // ORDER of a pair, it doesn't change what gets displayed.
  if (split.length !== 1) {
    const pair =
      side === 'a' ? [players?.a1, players?.a2] : [players?.b1, players?.b2];
    const explicit = pair.map((s) => s?.trim() ?? '').filter(Boolean);
    if (explicit.length === 2) return explicit;
  }
  return split;
};

/**
 * A side's players with the serve flags set. Singles (or a named team) is a
 * single entry that never carries the flags.
 */
export const playersOf = (
  side: SideKey,
  state: RacquetState,
  teamNames: { a: string; b: string },
  players?: Players
): Player[] => {
  const parts = partnersOf(side, teamNames, players);
  if (parts.length < 2) {
    return [{ name: parts[0] ?? '', isServer: false, isPartner: false }];
  }
  const isServingTeam =
    state.servingSide.toLowerCase() === side && !state.matchOver;
  // The engine names the serving player outright. Deriving it from the court
  // is only right for badminton and pickleball, where the server is by
  // definition whoever stands in the court the score parity dictates; in
  // tennis one player serves the whole game while the court alternates
  // deuce/ad every point, so the fallback would highlight their partner on
  // alternate rallies. Kept as a fallback for states reduced before the engine
  // tracked it.
  const serverSlot =
    state.serverSlot ??
    slotInCourt(
      state.partnerOnRight ?? { a: 1, b: 1 },
      side === 'a' ? 'A' : 'B',
      state.serverCourt
    );
  return parts.map((name, idx) => {
    const isServer = isServingTeam && idx + 1 === serverSlot;
    return { name, isServer, isPartner: isServingTeam && !isServer };
  });
};

/**
 * One boxed per-game cell, in game order. This is the core broadcast
 * convention: professional graphics tabulate each game in its own fixed-width
 * window rather than listing bare numbers, so the eye can count games at a
 * glance and the current game can be highlighted without moving anything.
 */
export type GameCell = {
  /** 1-based game number, for the G1 / G2 headers themes draw above cells. */
  n: number;
  a: number;
  b: number;
  /** Winner of a *completed* game. null while the game is still being played. */
  winner: SideKey | null;
  /** The game currently in play. At most one cell has this. */
  isCurrent: boolean;
};

/**
 * Derive the cell row from state. `state.games` keeps the in-progress game as
 * its last entry (except between games / at match end), which is exactly the
 * "current cell" every broadcast board highlights.
 */
export const gameCellsOf = (state: RacquetState): GameCell[] =>
  state.games.map((g, i) => {
    const isCurrent =
      !state.matchOver && !state.betweenGames && i === state.games.length - 1;
    const winner = isCurrent || g.a === g.b ? null : g.a > g.b ? 'a' : 'b';
    return { n: i + 1, a: g.a, b: g.b, winner, isCurrent };
  });

/**
 * ROADMAP E1.27 — the leading "games won" number only earns its space in BO5+.
 * In a single game there is nothing to count, and in BO3 the two or three
 * per-game cells already convey the standing; adding a third numeric column
 * there is noise. Tennis broadcasts draw the same line in the same place.
 */
export const showStanding = (config: RacquetConfig): boolean =>
  config.gamesToWin >= 3;

/**
 * Short code plate for a side — the "INA" / "DEN" of a BWF graphic, the
 * "MUN" / "LIV" of a football bug. Small surfaces (corner bugs, ribbon
 * centres) have no room for full names, and broadcast graphics solve that with
 * a code rather than by truncating mid-word.
 *
 * Derivation takes the FIRST word of the name. That looks arbitrary next to
 * "use the surname", so here is why it isn't:
 *
 * There is no rule that gets every name right, because word order encodes
 * family name inconsistently across the sport. Badminton's field is heavily
 * CHN / KOR / JPN / TPE, where the family name comes first, and BWF's own
 * graphics normalise to family-name-first ("AN Se Young", "AXELSEN Viktor").
 * So the two candidate rules fail differently:
 *
 *   last word  → An Se Young = "YOU", Tai Tzu-ying = "TZU"   ← nonsense
 *   first word → An Se Young = "AN",  Tai Tzu-ying = "TAI"   ← correct
 *                Viktor Axelsen = "VIK"                       ← informal, but reads
 *
 * Taking the last word produces a code that looks broken for a large share of
 * the actual player base; taking the first produces a merely informal one for
 * the rest. A wrong-but-readable default beats a wrong-and-confusing one, and
 * `meta.codes` is the escape hatch either way — it is also the seam the
 * branding work (E2.5) hangs richer per-side badges off.
 *
 * Team names that are already proper nouns fall out correctly: "Indonesia" → IND.
 */
export const teamCodeOf = (
  displayName: string,
  override?: string | null
): string => {
  const explicit = override?.trim();
  if (explicit) return explicit.slice(0, 4).toUpperCase();
  // First entrant only — a doubles pair gets the lead player's code, same as a
  // broadcast bug showing one code per side. Split on a bare slash so this holds
  // whether the caller passed a joined pair or an already-resolved single name.
  const lead = displayName.split('/')[0]?.trim() ?? '';
  const first = lead.split(/\s+/).find(Boolean);
  if (!first) return '—';
  return first.slice(0, 3).toUpperCase();
};

/**
 * Phrase the match-end reason for theme footer / WINNER captions.
 * Returns null when the match ended cleanly (or hasn't ended).
 */
export const endReasonLabel = (
  reason: RacquetState['endReason'] | undefined
): string | null => {
  switch (reason) {
    case 'walkover':
      return 'won by walkover';
    case 'retirement':
      return 'won by retirement';
    case 'default':
      return 'won by default';
    default:
      return null;
  }
};

/** Contextual banner shared by the themes that show one. */
export type StatusPill = {
  label: string;
  tone: 'accent' | 'warn' | 'muted';
  side: 'A' | 'B' | null;
};

/** Collapse a per-side flag pair into a pill side: null when both (or neither). */
const pointSide = (p: { a: boolean; b: boolean }): 'A' | 'B' | null => {
  if (p.a && p.b) return null;
  if (p.a) return 'A';
  if (p.b) return 'B';
  return null;
};

/** The highest-priority status worth announcing, or null when there is none. */
export const statusPillOf = (s: RacquetState): StatusPill | null => {
  if (s.matchOver) return null;
  if (s.suspended) return { label: 'SUSPENDED', tone: 'warn', side: null };
  if (s.timeout)
    return {
      label: `${s.timeout.kind.toUpperCase()} TIMEOUT`,
      tone: 'warn',
      side: s.timeout.side,
    };
  // Attribute the pill to the side actually at match/game point — under rally
  // scoring that is often the receiver, not the server. When both sides are a
  // point away (e.g. 29–29), side is null (neutral pill).
  if (s.isMatchPoint)
    return {
      label: 'MATCH POINT',
      tone: 'accent',
      side: pointSide(s.matchPoint),
    };
  // Set point outranks game point and is strictly narrower — the engine only
  // sets it when the same rally would also take the game — so checking it
  // first is what makes a theme say SET POINT rather than the weaker truth.
  if (s.setPoint.a || s.setPoint.b)
    return { label: 'SET POINT', tone: 'accent', side: pointSide(s.setPoint) };
  // Both sides one rally from the game: broadcasts name it rather than
  // flagging GAME POINT against both.
  if (s.decidingPoint)
    return {
      label:
        s.decidingPoint === 'golden'
          ? 'GOLDEN POINT'
          : s.decidingPoint === 'star'
            ? 'STAR POINT'
            : 'DECIDING POINT',
      tone: 'accent',
      side: null,
    };
  if (s.isGamePoint)
    return {
      label: 'GAME POINT',
      tone: 'accent',
      side: pointSide(s.gamePoint),
    };
  // Below game point by construction — the engine never sets both (at the
  // 29–29 cap the next point wins, so that reads GAME POINT). Neutral side:
  // deuce belongs to the scoreline, not to one team.
  if (s.isDeuce) return { label: 'DEUCE', tone: 'accent', side: null };
  if (s.atInterval) return { label: 'INTERVAL', tone: 'muted', side: null };
  // Lowest priority: a tiebreak lasts many rallies, so it is context rather
  // than an event, and anything above it is news.
  if (s.inTiebreak)
    return {
      label: s.inMatchTiebreak ? 'MATCH TIEBREAK' : 'TIEBREAK',
      tone: 'muted',
      side: null,
    };
  return null;
};

/** "BO3", "BO5" — the match length as a header abbreviation. */
export const bestOfLabel = (config: RacquetConfig): string =>
  `BO${config.gamesToWin * 2 - 1}`;

/**
 * Concatenated meta string used by most overlay/scoreboard headers.
 * `sportLabel` is only meant for tournament/event branding (e.g. "Pro League
 * Finals") — the sport itself is conveyed visually by the SportIcon every
 * theme renders, so callers should leave this empty for plain matches rather
 * than passing "BADMINTON".
 */
export const metaLineOf = (
  meta: ThemeMeta | undefined,
  config: RacquetConfig
): string => {
  const m = meta ?? {};
  return [m.sportLabel, bestOfLabel(config), m.round, m.category, m.courtLabel]
    .filter(Boolean)
    .join(' · ');
};

/**
 * Footer format caption: "Best of 3 · 21 points" / "Single game · …". The
 * separator is a parameter because the hall boards space it wider.
 */
export const formatLineOf = (
  config: RacquetConfig,
  separator = ' · '
): string => {
  const heading =
    config.gamesToWin === 1
      ? `Single ${unitNoun(config)}`
      : `Best of ${config.gamesToWin * 2 - 1}`;
  return `${heading}${separator}${formatHeadline(config)}`;
};

/** Everything a theme renders for one side. */
export type SideView = {
  side: SideKey;
  /** CSS color for the side — `teamColor(side)`. */
  color: string;
  players: Player[];
  /** Lead player's name, or the team name — what a code plate is derived from. */
  leadName: string;
  /** Operator override from `meta.codes`, when set. */
  codeOverride: string | null;
  /** Short code plate text — `teamCodeOf(leadName, codeOverride)`. */
  code: string;
  cards: Cards;
  /**
   * The big numeral — "the score right now". A string, because tennis's is
   * "15" / "40" / "AD" rather than a rally count (a tiebreak goes back to plain
   * integers). Every other format prints the current game's score.
   */
  score: string;
  gamesWon: number;
  /** Active rally play — false between games and at match end, so the serve
   *  marker gives way to the GAME WON / WINNER chips at those boundaries. */
  isServing: boolean;
  /** Won the most recently completed game (between games, and at match end). */
  isLastGameWinner: boolean;
  /** Won the match. At match end this and `isLastGameWinner` both hold —
   *  themes pick whichever chip they want. */
  isMatchWinner: boolean;
};

export type ThemeState = {
  sides: Record<SideKey, SideView>;
  /** Per-game cells, in order — see `gameCellsOf`. */
  cells: GameCell[];
  /** Either side lists two players. */
  isDoubles: boolean;
  /**
   * True when the format has a point tier below the entries in `state.games`
   * — tennis and padel, where a `games` entry is a SET and the live rally
   * tally sits in `state.points`. Then the current set's 4–3 is settled
   * history at the set level and belongs in a cell, exactly as a broadcast
   * draws it (`Set1 6 | Set2 4 | 40`); under rally scoring the current game IS
   * the big numeral, so including it would print the same number twice.
   */
  showsPointTier: boolean;
  /** "GAME" or "SET" — what one entry of `state.games` is in this format. */
  unitWord: string;
  /** "G" or "S". */
  unitInitial: string;
  /** "GAME WON" / "SET WON". */
  wonLabel: string;
  status: StatusPill | null;
  endReason: string | null;
  /** False on the post-game render, where "LIVE" would be a lie. */
  isLive: boolean;
  /** Show the games-won standing column (BO5+). */
  withStanding: boolean;
  /** `metaLineOf(meta, config)`. */
  metaLine: string;
};

/** Derive everything a theme renders from its props. Pure. */
export const deriveThemeState = ({
  state,
  config,
  teamNames,
  players,
  meta,
}: ThemeProps): ThemeState => {
  const currentGame = state.games[state.games.length - 1] ?? { a: 0, b: 0 };
  const lastGameWinner = ((): SideKey | null => {
    if (!state.betweenGames && !state.matchOver) return null;
    const last = state.games[state.games.length - 1];
    if (!last || last.a === last.b) return null;
    return last.a > last.b ? 'a' : 'b';
  })();
  const isRallyLive = !state.matchOver && !state.betweenGames;

  const sideView = (side: SideKey): SideView => {
    const sidePlayers = playersOf(side, state, teamNames, players);
    const leadName = sidePlayers[0]?.name || teamNames[side];
    const codeOverride = meta?.codes?.[side] ?? null;
    return {
      side,
      color: teamColor(side),
      players: sidePlayers,
      leadName,
      codeOverride,
      code: teamCodeOf(leadName, codeOverride),
      cards: state.cards?.[side] ?? NO_CARDS,
      score:
        config.scoring === 'tennis'
          ? pointLabel(
              state.points,
              side === 'a' ? 'A' : 'B',
              state.inTiebreak,
              config
            )
          : String(currentGame[side]),
      gamesWon: state.gamesWon[side],
      isServing: isRallyLive && state.servingSide.toLowerCase() === side,
      isLastGameWinner: lastGameWinner === side,
      // Defensive lowercase: the engine writes "A" / "B".
      isMatchWinner: state.matchOver && state.winner?.toLowerCase() === side,
    };
  };

  const sides = { a: sideView('a'), b: sideView('b') };
  const unitWord = unitNoun(config).toUpperCase();

  return {
    sides,
    cells: gameCellsOf(state),
    isDoubles: sides.a.players.length > 1 || sides.b.players.length > 1,
    showsPointTier: config.scoring === 'tennis',
    unitWord,
    unitInitial: unitWord.charAt(0),
    wonLabel: `${unitWord} WON`,
    status: statusPillOf(state),
    endReason: endReasonLabel(state.endReason),
    isLive: meta?.isLive !== false,
    withStanding: showStanding(config),
    metaLine: metaLineOf(meta, config),
  };
};
