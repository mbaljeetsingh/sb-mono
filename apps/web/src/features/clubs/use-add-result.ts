import {
  checkTypedResult,
  finalGameWinner,
  type GameScore,
  getPreset,
  legalDoubles,
  type SportPresetId,
  typedResultConfig,
} from '@sb/engine';
import {
  formatForSport,
  gamesToWinOf,
  isPresetId,
  NO_PLAYERS,
  type SportId,
  sportIdFromPreset,
} from '@sb/sync';
import { useState } from 'react';
import type { Club, ClubMatch } from '@/data/clubs';
import type { FormatPatch } from '@/features/new-match/format-choices';
import { cleanPlayerName, pickerPlayers } from '@/lib/club-players';
import { typeableSports } from '@/lib/club-sports';
import type { ClubSlot } from '@/lib/club-table';

// The Add result form's state: who played (names, from the club's list or
// typed in) and the game scores, checked against the sport's format as they
// are typed.

export type ScoreDraft = { a: string; b: string };

const ALL: ClubSlot[] = ['a1', 'a2', 'b1', 'b2'];
const FIRSTS: ClubSlot[] = ['a1', 'b1'];

const NO_PICKS: Record<ClubSlot, string> = { a1: '', a2: '', b1: '', b2: '' };

const isBlank = (value: string) => value.trim() === '';
const fold = (name: string) => cleanPlayerName(name).toLowerCase();

/** What's wrong with the typed rows before the score itself is checked:
 *  a game left out before a later one, or a game with one side only. */
function draftProblem(rows: readonly ScoreDraft[]): string | null {
  const index = rows.findIndex((g) => isBlank(g.a) || isBlank(g.b));
  if (index < 0) return null;
  const game = rows[index]!;
  return isBlank(game.a) && isBlank(game.b)
    ? `Game ${index + 1} has no score.`
    : `Enter both scores for game ${index + 1}.`;
}

const blankGames = (bestOf: number): ScoreDraft[] =>
  Array.from({ length: bestOf }, () => ({ a: '', b: '' }));

/** The players of a match, by slot, in the club's current spelling. */
function picksFrom(club: Club, match: ClubMatch): Record<ClubSlot, string> {
  const picks = { ...NO_PICKS };
  for (const slot of match.is_doubles ? ALL : FIRSTS) {
    const id = match.slots[slot];
    picks[slot] =
      (id && club.players.find((p) => p.id === id && !p.isRemoved)?.name) ||
      match.players[slot] ||
      '';
  }
  return picks;
}

/**
 * The form, starting from `from` when given: its sport, points, singles or
 * doubles and players, with empty scores. Add result passes the club's
 * latest match (usually the people still playing), Add game the result's.
 */
export function useAddResult(
  club: Club,
  matches: readonly ClubMatch[],
  from: ClubMatch | null = null
) {
  const sports = typeableSports(club.sports);
  const fromSport = from ? sportIdFromPreset(from.sport_preset) : null;
  const startsFrom = fromSport && sports.includes(fromSport) ? from : null;
  const [chosen, setChosen] = useState<SportId>(
    (startsFrom && fromSport) || sports[0] || 'badminton'
  );
  // The club's sports changed since this form was opened.
  const sport = sports.includes(chosen) ? chosen : (sports[0] ?? 'badminton');
  // One game by default: casual groups play one and change teams.
  const [bestOf, setBestOf] = useState(1);
  const [chosenPreset, setPreset] = useState((): SportPresetId =>
    startsFrom && isPresetId(startsFrom.sport_preset)
      ? startsFrom.sport_preset
      : formatForSport(sport, true).preset
  );
  const preset =
    getPreset(chosenPreset).sport === sport
      ? chosenPreset
      : formatForSport(sport, true).preset;
  const format = { preset, bestOf };
  const [picks, setPicks] = useState(() =>
    startsFrom ? picksFrom(club, startsFrom) : NO_PICKS
  );
  // Singles or doubles as chosen, within the sport's rules (squash:
  // singles, padel: doubles).
  const [wantsDoubles, setDoubles] = useState(startsFrom?.is_doubles ?? true);
  const isDoubles = legalDoubles(sport, wantsDoubles);
  const [games, setGames] = useState<ScoreDraft[]>(() =>
    blankGames(format.bestOf)
  );
  /** Keep what's typed in the games that stay. */
  const resize = (bestOf: number) =>
    setGames((current) =>
      blankGames(bestOf).map((blank, i) => current[i] ?? blank)
    );

  const slots = isDoubles ? ALL : FIRSTS;
  // Whoever played last first: usually the people still at the court.
  const clubNames = pickerPlayers(club.players, matches).map((p) => p.name);
  const picked = slots.map((slot) => fold(picks[slot])).filter(Boolean);
  const hasAllPlayers = picked.length === slots.length;
  const hasRepeat = new Set(picked).size < picked.length;

  // The games up to the last one with a score; an empty one before it is
  // a mistake, not a game to skip.
  let typedCount = 0;
  games.forEach((g, i) => {
    if (!isBlank(g.a) || !isBlank(g.b)) typedCount = i + 1;
  });
  const typed = games.slice(0, typedCount);
  const incomplete = draftProblem(typed);
  const scores: GameScore[] = typed.map((g) => ({
    a: Number(g.a),
    b: Number(g.b),
  }));
  const cfg = typedResultConfig(format.preset, gamesToWinOf(format.bestOf));
  // The games played count, even when they stopped short of the best of.
  const check = checkTypedResult(scores, cfg, { isStopAllowed: true });
  // No game goes past the cap (30 in badminton's 21); without one, two digits.
  const maxPoints = cfg.cap ?? 99;
  /** A game with both scores in that can't be how it finished. */
  const isGameBad = (index: number) => {
    const g = games[index];
    if (!g || isBlank(g.a) || isBlank(g.b)) return false;
    return !finalGameWinner({ a: Number(g.a), b: Number(g.b) }, cfg);
  };

  const problem = hasRepeat
    ? 'Each player can only play once.'
    : (incomplete ?? (typed.length && !check.ok ? check.reason : null));

  return {
    sport,
    sports,
    /** Another sport: its own doubles rule and number of games. */
    setSport: (next: SportId) => {
      if (next === sport) return;
      setChosen(next);
      setPreset(formatForSport(next, true).preset);
    },
    format,
    /** Points and match length, as on setup. */
    setFormat: (patch: FormatPatch) => {
      if (patch.preset) setPreset(patch.preset);
      if (patch.bestOf) {
        setBestOf(patch.bestOf);
        resize(patch.bestOf);
      }
    },
    isDoubles,
    /** The players in this match. */
    slots,
    setDoubles,
    clubNames,
    picks,
    pick: (slot: ClubSlot, name: string) =>
      setPicks((current) => ({ ...current, [slot]: cleanPlayerName(name) })),
    /** The names picked in the other boxes. */
    pickedBesides: (slot: ClubSlot) =>
      slots.filter((s) => s !== slot && picks[s]).map((s) => picks[s]),
    games,
    setGame: (index: number, side: 'a' | 'b', value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, 2);
      if (digits && Number(digits) > maxPoints) return;
      setGames((current) =>
        current.map((g, i) => (i === index ? { ...g, [side]: digits } : g))
      );
    },
    isGameBad,
    problem,
    result:
      hasAllPlayers && !hasRepeat && !incomplete && check.ok ? check : null,
    /** The picked names, by slot. */
    names: () => {
      const names = { ...NO_PLAYERS };
      for (const slot of slots) names[slot] = picks[slot];
      return names;
    },
    hasPicks: slots.some((slot) => picks[slot]),
    /** Start the players over: others are playing now. */
    clearPlayers: () => setPicks(NO_PICKS),
  };
}

export type AddResult = ReturnType<typeof useAddResult>;
