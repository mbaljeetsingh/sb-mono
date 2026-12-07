import {
  defaultPresetBySport,
  type SportPresetId,
  sportPresets,
} from '@sb/engine';
import { isPresetId } from '@sb/sync';
import { isDoublesOnly, isSinglesOnly, SPORTS, type SportId } from './sports';

// The format half of /new (sport, singles/doubles, preset, match length) and
// its sticky copy in `sb:last-format`. Pure, so stale stored values are
// validated back against the registry in one testable place.

export type FormatChoice = {
  sport: SportId;
  isDoubles: boolean;
  preset: SportPresetId;
  /** Best of N games/sets; 1 is a single game. */
  bestOf: number;
};

/** `sb:last-format`, in the shape apps/app wrote it. */
export type StoredFormat = {
  sport: SportId;
  isDoubles: boolean;
  formatPreset: SportPresetId;
  matchLength: 'single' | 'best-of';
  bestOfN: number;
};

export const LAST_FORMAT_KEY = 'sb:last-format';

const FALLBACK_PRESET: SportPresetId = 'badminton-21';

const isSportId = (value: unknown): value is SportId =>
  SPORTS.some((s) => s.id === value && s.enabled);

/** Padel has no singles and squash no doubles here; everything else keeps the wish. */
export const legalDoubles = (sport: SportId, wanted: boolean): boolean =>
  isDoublesOnly(sport) ? true : isSinglesOnly(sport) ? false : wanted;

const defaultPreset = (sport: SportId): SportPresetId =>
  defaultPresetBySport[sport] ?? FALLBACK_PRESET;

/** A sport's natural format: its official preset at that preset's length. */
export function formatForSport(
  sport: SportId,
  isDoubles: boolean
): FormatChoice {
  const preset = defaultPreset(sport);
  return {
    sport,
    isDoubles: legalDoubles(sport, isDoubles),
    preset,
    bestOf: sportPresets[preset].config.gamesToWin * 2 - 1,
  };
}

/** Read `sb:last-format` back, replacing anything this build can't score. */
export function seedFormat(stored: unknown): FormatChoice {
  const s = (stored && typeof stored === 'object' ? stored : {}) as Partial<
    Record<keyof StoredFormat, unknown>
  >;
  const sport = isSportId(s.sport) ? s.sport : 'badminton';
  const preset =
    isPresetId(s.formatPreset) && sportPresets[s.formatPreset].sport === sport
      ? s.formatPreset
      : defaultPreset(sport);
  const bestOfN =
    typeof s.bestOfN === 'number' &&
    Number.isInteger(s.bestOfN) &&
    s.bestOfN >= 3 &&
    s.bestOfN <= 11 &&
    s.bestOfN % 2 === 1
      ? s.bestOfN
      : 3;
  return {
    sport,
    isDoubles: legalDoubles(sport, s.isDoubles === true),
    preset,
    bestOf: s.matchLength === 'best-of' ? bestOfN : 1,
  };
}

export const toStoredFormat = (f: FormatChoice): StoredFormat => ({
  sport: f.sport,
  isDoubles: f.isDoubles,
  formatPreset: f.preset,
  matchLength: f.bestOf > 1 ? 'best-of' : 'single',
  bestOfN: f.bestOf > 1 ? f.bestOf : 3,
});

export const gamesToWinOf = (bestOf: number): number => Math.ceil(bestOf / 2);

/** 1 · 3 · 5 · 7, plus a longer length a stored format or rematch brought in. */
export const bestOfOptions = (current: number): number[] =>
  [...new Set([1, 3, 5, 7, current])].sort((a, b) => a - b);
