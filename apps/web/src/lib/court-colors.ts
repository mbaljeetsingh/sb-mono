// Court-color variants for the playing surface. The catalogue (ids, labels,
// mats) lives in @sb/court, beside the court geometry; this file
// adds the web's Tailwind surface classes and resolves tokens as CSS
// variables. A per-DEVICE operator preference (localStorage
// `sb:court-color`, sport → variant id): it never syncs.

import { COURT_COLORS, courtColor, courtPaintTokens } from '@sb/court';
import type { SportId } from '@sb/sync';

export type CourtColorVariant = {
  id: string;
  label: string;
  /** Tailwind bg-* utility backed by a --court-* token (light+dark aware).
   *  The current /control surface; the Floor court uses `mat`. */
  class: string;
  /** Floor mat: a --mat-* token, the same in light and dark mode. */
  mat: string;
  /** Maple: a light floor, so ink numerals, red lines and an edge. */
  isLightFloor?: boolean;
};

// Whole literal class strings, so Tailwind's scanner sees each one.
const SURFACE_CLASS: Record<SportId, Record<string, string>> = {
  badminton: { green: 'bg-court-badminton', blue: 'bg-court-blue' },
  'table-tennis': { blue: 'bg-court-tabletennis', red: 'bg-court-red' },
  tennis: { hard: 'bg-court-tennis', clay: 'bg-court-clay' },
  pickleball: { green: 'bg-court-pickleball', blue: 'bg-court-blue' },
  padel: {
    blue: 'bg-court-padel',
    green: 'bg-court-turf',
    clay: 'bg-court-clay',
  },
  squash: { maple: 'bg-court-squash', blue: 'bg-court-blue' },
};

const cssVar = (token: string) => `var(--${token})`;

export const courtColorVariants = Object.fromEntries(
  (Object.keys(COURT_COLORS) as SportId[]).map((sport) => [
    sport,
    COURT_COLORS[sport].map(({ id, label, mat, isLightFloor }) => ({
      id,
      label,
      class: SURFACE_CLASS[sport][id] ?? '',
      mat: cssVar(mat),
      ...(isLightFloor && { isLightFloor }),
    })),
  ])
) as Record<SportId, CourtColorVariant[]>;

/** The sport's variant for a stored choice. Unknown ids fall back to the
 *  sport's first variant, so a stale stored value can't blank the mat. */
export const courtColorVariant = (
  sport: SportId,
  chosenId: string | undefined
): CourtColorVariant => {
  const { id } = courtColor(sport, chosenId);
  return courtColorVariants[sport].find((v) => v.id === id)!;
};

/** Resolve the mat class for a sport + stored choice (the /control surface). */
export const courtSurfaceClass = (
  sport: SportId,
  chosenId: string | undefined
): string => courtColorVariant(sport, chosenId).class;

/** Paint for the Floor court: everything drawn on the mat. */
export type CourtPaint = {
  mat: string;
  line: string;
  numeral: string;
  /** Outline around the mat; transparent except a light floor on a light page. */
  edge: string;
};

/** The floor around setup's court on a phone: a dark shade of its mat (a
 *  light one on a light page), filling the space the court's shape leaves. */
export const courtFloor = (sport: SportId, chosenId: string | undefined) =>
  `color-mix(in oklab, ${courtPaint(sport, chosenId).mat} 28%, var(--background))`;

export const courtPaint = (
  sport: SportId,
  chosenId: string | undefined
): CourtPaint => {
  const tokens = courtPaintTokens(sport, chosenId);
  return {
    mat: cssVar(tokens.mat),
    line: cssVar(tokens.line),
    numeral: cssVar(tokens.numeral),
    edge: tokens.edge ? cssVar(tokens.edge) : 'transparent',
  };
};
