import type { SportPresetId } from './registry';

/** Each preset's label in the setup rail, which is about 90 px wide on a
 *  phone. Plain numbers read as points to win. Typed by preset id so a new
 *  preset can't ship without one. */
export const PRESET_SHORT: Record<SportPresetId, string> = {
  'badminton-21': '21',
  'badminton-15': '15',
  'tennis-official': 'Official',
  'tennis-match-tiebreak': 'Match TB',
  'tennis-fast4': 'Fast4',
  'tennis-basic': 'Games',
  'pickleball-official': 'Side-out 11',
  'pickleball-official-15': 'Side-out 15',
  'pickleball-classic': 'Rally 11',
  'pickleball-rally': 'Rally 21',
  'padel-official': 'Advantage',
  'padel-star': 'Star point',
  'padel-golden': 'Golden',
  'table-tennis': '11',
  'table-tennis-21': '21',
  'squash-par11': 'PAR 11',
  'squash-classic': 'Classic 9',
};

/**
 * How /new names and explains each format: a short label for the scoring
 * toggle, and one plain sentence of how it plays.
 *
 * Setup copy, apart from `formatHeadline`/`formatDetail`, which stay for
 * compact contexts. Shared so the web and Expo setup screens say the same. Typed by preset id so a new preset can't ship
 * without an entry. Sentences describe the GAME's rules only, never match
 * length: the Best-of control overrides a preset's length, so "one game to 21"
 * would be wrong the moment someone picks best of 3.
 */
export const presetCopy: Record<
  SportPresetId,
  { label: string; blurb: string }
> = {
  'badminton-21': {
    label: 'Official · 21',
    blurb: 'Every rally scores. Games to 21, win by 2, capped at 30.',
  },
  'badminton-15': {
    label: '15-point',
    blurb:
      'Every rally scores. Games to 15, win by 2, capped at 21 — the BWF 2027 proposal.',
  },
  'tennis-official': {
    label: 'Official',
    blurb: '15, 30, 40, advantage. Sets to 6 with a tiebreak at 6–6.',
  },
  'tennis-match-tiebreak': {
    label: 'No-ad · match TB',
    blurb:
      'No advantage — 40–40 is one deciding point. A 10-point match tiebreak replaces the deciding set.',
  },
  'tennis-fast4': {
    label: 'Fast4',
    blurb: 'Sets to 4, no advantage, tiebreak to 5 at 3–3.',
  },
  'tennis-basic': {
    label: 'Games only',
    blurb: 'One tap per game — no points. Sets to 6, win by 2.',
  },
  'pickleball-official': {
    label: 'Official · 11',
    blurb:
      'Only the serving side scores. Games to 11, win by 2; doubles opens each game at 0‑0‑2.',
  },
  'pickleball-official-15': {
    label: 'Official · 15',
    blurb: 'Only the serving side scores. Games to 15, win by 2.',
  },
  'pickleball-classic': {
    label: 'Rally · 11',
    blurb: 'Every rally scores, like badminton. Games to 11, win by 2.',
  },
  'pickleball-rally': {
    label: 'Rally · 21',
    blurb: 'Every rally scores, like badminton. Games to 21, win by 2.',
  },
  'padel-official': {
    label: 'Advantage',
    blurb: '15, 30, 40, advantage. Sets to 6 with a tiebreak at 6–6.',
  },
  'padel-star': {
    label: 'Star point',
    blurb:
      'Two advantages, then a third deuce is one deciding point (FIP 2026). Tiebreak at 6–6.',
  },
  'padel-golden': {
    label: 'Golden point',
    blurb: '40–40 is decided by one rally. Sets to 6, tiebreak at 6–6.',
  },
  'table-tennis': {
    label: 'Official · 11',
    blurb:
      'Every rally scores. Games to 11, win by 2; serve changes every 2 points.',
  },
  'table-tennis-21': {
    label: 'Classic · 21',
    blurb: 'Every rally scores. Games to 21, win by 2; serve changes every 5.',
  },
  'squash-par11': {
    label: 'Official · PAR 11',
    blurb: 'Every rally scores. Games to 11, win by 2.',
  },
  'squash-classic': {
    label: 'Classic · 9',
    blurb:
      'Only the server scores. Games to 9 — at 8–all the receiver picks 9 or 10.',
  },
};
