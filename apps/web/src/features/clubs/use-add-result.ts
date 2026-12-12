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

import { isClearedFor, markClubCleared } from './club-cleared';
import type { ScoreDraft } from './game-score-table';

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

/** The players of a match, by slot, in the club's current spelling. A
 *  player removed since stays out: saving their name would bring them back
 *  into the club. */
function picksFrom(club: Club, match: ClubMatch): Record<ClubSlot, string> {
  const picks = { ...NO_PICKS };
  for (const slot of match.is_doubles ? ALL : FIRSTS) {
    const id = match.slots[slot];
    const player = id ? club.players.find((p) => p.id === id) : undefined;
    picks[slot] = player
      ? player.isRemoved
        ? ''
        : player.name
      : match.players[slot] || '';
  }
  return picks;
}

/**
 * The form, starting from `from` when given: its sport, points, singles or
 * doubles and players, with empty scores. Add result passes the club's
 * latest match (usually the people still playing).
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
  const [chosenPreset, setPreset] = useState((): SportPresetId =>
    startsFrom && isPresetId(startsFrom.sport_preset)
      ? startsFrom.sport_preset
      : formatForSport(sport, true).preset
  );
  const preset =
    getPreset(chosenPreset).sport === sport
      ? chosenPreset
      : formatForSport(sport, true).preset;
  // Every game is its own one-game result: a club plays as many as it
  // likes, and Results puts a pairing's games on a day in one row.
  const format = { preset, bestOf: 1 };
  // Its players, unless they were cleared here (Add result or the setup
  // court) since it was played.
  const [picks, setPicks] = useState(() =>
    startsFrom && !isClearedFor(club.id, startsFrom.id)
      ? picksFrom(club, startsFrom)
      : NO_PICKS
  );
  // Singles or doubles as chosen, within the sport's rules (squash:
  // singles, padel: doubles).
  const [wantsDoubles, setDoubles] = useState(startsFrom?.is_doubles ?? true);
  const isDoubles = legalDoubles(sport, wantsDoubles);
  const [games, setGames] = useState<ScoreDraft[]>(() => blankGames(1));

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
  const cfg = typedResultConfig(format.preset, 1);
  // Each game on its own: a one-game result.
  const checks = scores.map((score) => checkTypedResult([score], cfg));
  const badIndex = checks.findIndex((c) => !c.ok);
  const bad = checks[badIndex];
  const checkProblem =
    bad && !bad.ok
      ? scores.length > 1
        ? `Game ${badIndex + 1}: ${bad.reason}`
        : bad.reason
      : null;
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
    : (incomplete ?? checkProblem);

  return {
    sport,
    sports,
    /** Another sport: its own doubles rule and points. */
    setSport: (next: SportId) => {
      if (next === sport) return;
      setChosen(next);
      setPreset(formatForSport(next, true).preset);
    },
    format,
    /** Points, as on setup. */
    setFormat: (patch: FormatPatch) => {
      if (patch.preset) setPreset(patch.preset);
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
      setGames((current) => {
        const next = current.map((g, i) =>
          i === index ? { ...g, [side]: digits } : g
        );
        // A finished game's score in the last row opens the next game's.
        const last = next.at(-1)!;
        const isFinished =
          !isBlank(last.a) &&
          !isBlank(last.b) &&
          !!finalGameWinner({ a: Number(last.a), b: Number(last.b) }, cfg);
        return isFinished ? [...next, { a: '', b: '' }] : next;
      });
    },
    isGameBad,
    /** Take the first `count` games off the form once they are saved, so
     *  a retry after a failure saves only the rest. */
    dropGames: (count: number) =>
      setGames((current) => {
        const rest = current.slice(count);
        return rest.length ? rest : blankGames(1);
      }),
    /** The highest score a game allows. */
    maxPoints,
    problem,
    /** Each game's result, ready to save; null until all are. */
    results:
      hasAllPlayers &&
      !hasRepeat &&
      !incomplete &&
      checks.length > 0 &&
      badIndex < 0
        ? checks.flatMap((c) => (c.ok ? [c] : []))
        : null,
    /** The picked names, by slot. */
    names: () => {
      const names = { ...NO_PLAYERS };
      for (const slot of slots) names[slot] = picks[slot];
      return names;
    },
    hasPicks: slots.some((slot) => picks[slot]),
    /** Start the players over: others are playing now. */
    clearPlayers: () => {
      setPicks(NO_PICKS);
      markClubCleared(club.id, from?.id);
    },
  };
}

export type AddResult = ReturnType<typeof useAddResult>;
