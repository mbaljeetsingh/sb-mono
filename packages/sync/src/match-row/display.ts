import { type SportPresetId, getPreset } from '@sb/engine';
import type { MatchFormat, MatchMeta, PlayerNames, TeamNames } from './derive';

/** Display-only title case: "alice smith" → "Alice Smith", "alice / bob" →
 *  "Alice / Bob". Unicode-aware. Storage keeps input as typed. */
export const titleCase = (s: string): string =>
  s
    ? s.replace(
        /(^|[^\p{L}])(\p{L})/gu,
        (_, before: string, letter: string) => before + letter.toUpperCase()
      )
    : s;

const show = (s: string) => titleCase(s.trim());

/** Trimmed, title-cased team and per-slot player names. No placeholder
 *  fallback: /new always seeds them, and an empty string stays empty. Themes
 *  place the doubles serve highlight from `players`, not by splitting the
 *  joined team name. */
export const displayNames = (
  meta: MatchMeta
): { teamNames: TeamNames; players: PlayerNames } => ({
  teamNames: { a: show(meta.teamNames.a), b: show(meta.teamNames.b) },
  players: {
    a1: show(meta.players.a1),
    a2: show(meta.players.a2),
    b1: show(meta.players.b1),
    b2: show(meta.players.b2),
  },
});

/** "Single" or "BO3", "BO5"… */
export const seriesLabel = (gamesToWin: number): string =>
  gamesToWin === 1 ? 'Single' : `BO${gamesToWin * 2 - 1}`;

// Spelled out per preset rather than derived: `pointsPerGame` means games per
// SET under tennis scoring, so a generic "P6" would read as a six-point game.
const PRESET_LABELS: Record<SportPresetId, string> = {
  'badminton-21': 'BWF 21',
  'badminton-15': '15 (2027)',
  'tennis-official': 'Tennis',
  'tennis-match-tiebreak': 'Tennis · no-ad',
  'tennis-fast4': 'Fast4',
  'tennis-basic': 'Tennis · 6',
  'pickleball-official': 'PB 11',
  'pickleball-official-15': 'PB 15',
  'pickleball-classic': 'PB rally 11',
  'pickleball-rally': 'PB rally 21',
  'padel-official': 'Padel',
  'padel-star': 'Padel · star',
  'padel-golden': 'Padel · GP',
  'table-tennis': 'TT 11',
  'table-tennis-21': 'TT 21',
  'squash-par11': 'PAR 11',
  'squash-classic': 'Classic 9',
};

/** Short chip text for a format's preset. */
export const presetLabel = (format: MatchFormat): string =>
  PRESET_LABELS[format.preset] ??
  `P${getPreset(format.preset).config.pointsPerGame}`;
