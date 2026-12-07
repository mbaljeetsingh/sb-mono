// Court-color variants for the playing surface. A per-DEVICE operator
// preference (localStorage `sb:court-color`, sport → variant id), same class
// of thing as `sb:control-layout`: it changes how this operator's screen
// looks, so it never syncs. Curated venue colors only — a free color picker
// invites unreadable courts and breaks the tuned line contrast.
//
// Variant ids are stored on devices: add ids, never rename or drop one.

import type { SportId } from './sports';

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

export const courtColorVariants: Record<SportId, CourtColorVariant[]> = {
  badminton: [
    {
      id: 'green',
      label: 'Court green',
      class: 'bg-court-badminton',
      mat: 'var(--mat-badminton-green)',
    },
    {
      id: 'blue',
      label: 'Event blue',
      class: 'bg-court-blue',
      mat: 'var(--mat-badminton-blue)',
    },
  ],
  'table-tennis': [
    {
      id: 'blue',
      label: 'Table blue',
      class: 'bg-court-tabletennis',
      mat: 'var(--mat-tabletennis-blue)',
    },
    {
      id: 'red',
      label: 'Table red',
      class: 'bg-court-red',
      mat: 'var(--mat-tabletennis-red)',
    },
  ],
  tennis: [
    {
      id: 'hard',
      label: 'Hard court',
      class: 'bg-court-tennis',
      mat: 'var(--mat-tennis-hard)',
    },
    {
      id: 'clay',
      label: 'Clay',
      class: 'bg-court-clay',
      mat: 'var(--mat-tennis-clay)',
    },
  ],
  pickleball: [
    {
      id: 'green',
      label: 'Court green',
      class: 'bg-court-pickleball',
      mat: 'var(--mat-pickleball-green)',
    },
    {
      id: 'blue',
      label: 'Court blue',
      class: 'bg-court-blue',
      mat: 'var(--mat-pickleball-blue)',
    },
  ],
  // Padel is played on artificial turf, which clubs lay in blue or green far
  // more often than the terracotta the sport started on. Terracotta borrows
  // the tennis clay mat.
  padel: [
    {
      id: 'blue',
      label: 'Turf blue',
      class: 'bg-court-padel',
      mat: 'var(--mat-padel-blue)',
    },
    {
      id: 'green',
      label: 'Turf green',
      class: 'bg-court-turf',
      mat: 'var(--mat-padel-green)',
    },
    {
      id: 'clay',
      label: 'Terracotta',
      class: 'bg-court-clay',
      mat: 'var(--mat-tennis-clay)',
    },
  ],
  // Club courts are maple; the tour's glass show courts are usually floored
  // blue so the ball reads on camera (the badminton event-blue mat).
  squash: [
    {
      id: 'maple',
      label: 'Maple',
      class: 'bg-court-squash',
      mat: 'var(--mat-squash-maple)',
      isLightFloor: true,
    },
    {
      id: 'blue',
      label: 'Glass court blue',
      class: 'bg-court-blue',
      mat: 'var(--mat-badminton-blue)',
    },
  ],
};

/** The sport's variant for a stored choice. Unknown ids fall back to the
 *  sport's first variant, so a stale stored value can't blank the mat. */
export const courtColorVariant = (
  sport: SportId,
  chosenId: string | undefined
): CourtColorVariant => {
  const list = courtColorVariants[sport];
  return list.find((v) => v.id === chosenId) ?? list[0]!;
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

export const courtPaint = (
  sport: SportId,
  chosenId: string | undefined
): CourtPaint => {
  const variant = courtColorVariant(sport, chosenId);
  return variant.isLightFloor
    ? {
        mat: variant.mat,
        line: 'var(--court-paint-light-floor)',
        numeral: 'var(--court-numeral-light-floor)',
        edge: 'var(--light-floor-edge)',
      }
    : {
        mat: variant.mat,
        line: 'var(--court-paint)',
        numeral: 'var(--court-paint)',
        edge: 'transparent',
      };
};
