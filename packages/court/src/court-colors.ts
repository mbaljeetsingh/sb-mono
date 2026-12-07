import type { CourtSport } from './court-types';

// Court-colour variants for the Floor mat: curated venue colours, one list
// per sport. A per-device preference (`sb:court-color`, sport → variant id)
// picks one; it changes how this operator's screen looks and never syncs. A
// free colour picker would invite unreadable courts and break the tuned line
// contrast.
//
// Colours are design-token names, not values: the web resolves them as CSS
// variables (`var(--mat-badminton-green)`), the Expo app from its generated
// palette. Both read apps/web/src/styles/theme.css.
//
// Variant ids are stored on devices: add ids, never rename or drop one.

export type CourtColor = {
  id: string;
  label: string;
  /** The mat's token, the same in light and dark mode. */
  mat: string;
  /** Maple: a light floor, so ink numerals, red lines and an edge. */
  isLightFloor?: boolean;
};

export const COURT_COLORS: Record<CourtSport, CourtColor[]> = {
  badminton: [
    { id: 'green', label: 'Court green', mat: 'mat-badminton-green' },
    { id: 'blue', label: 'Event blue', mat: 'mat-badminton-blue' },
  ],
  'table-tennis': [
    { id: 'blue', label: 'Table blue', mat: 'mat-tabletennis-blue' },
    { id: 'red', label: 'Table red', mat: 'mat-tabletennis-red' },
  ],
  tennis: [
    { id: 'hard', label: 'Hard court', mat: 'mat-tennis-hard' },
    { id: 'clay', label: 'Clay', mat: 'mat-tennis-clay' },
  ],
  pickleball: [
    { id: 'green', label: 'Court green', mat: 'mat-pickleball-green' },
    { id: 'blue', label: 'Court blue', mat: 'mat-pickleball-blue' },
  ],
  // Padel is played on artificial turf, which clubs lay in blue or green far
  // more often than the terracotta the sport started on. Terracotta borrows
  // the tennis clay mat.
  padel: [
    { id: 'blue', label: 'Turf blue', mat: 'mat-padel-blue' },
    { id: 'green', label: 'Turf green', mat: 'mat-padel-green' },
    { id: 'clay', label: 'Terracotta', mat: 'mat-tennis-clay' },
  ],
  // Club courts are maple; the tour's glass show courts are usually floored
  // blue so the ball reads on camera (the badminton event-blue mat).
  squash: [
    {
      id: 'maple',
      label: 'Maple',
      mat: 'mat-squash-maple',
      isLightFloor: true,
    },
    { id: 'blue', label: 'Glass court blue', mat: 'mat-badminton-blue' },
  ],
};

/** The sport's variant for a stored choice. Unknown ids fall back to the
 *  sport's first variant, so a stale stored value can't blank the mat. */
export const courtColor = (
  sport: CourtSport,
  chosenId: string | undefined
): CourtColor => {
  const list = COURT_COLORS[sport];
  return list.find((v) => v.id === chosenId) ?? (list[0] as CourtColor);
};

/** Everything painted on the mat, as token names. `edge` (an outline round
 *  the mat) is null except on a light floor. */
export type CourtPaintTokens = {
  mat: string;
  line: string;
  numeral: string;
  edge: string | null;
};

export const courtPaintTokens = (
  sport: CourtSport,
  chosenId: string | undefined
): CourtPaintTokens => {
  const variant = courtColor(sport, chosenId);
  return variant.isLightFloor
    ? {
        mat: variant.mat,
        line: 'court-paint-light-floor',
        numeral: 'court-numeral-light-floor',
        edge: 'light-floor-edge',
      }
    : {
        mat: variant.mat,
        line: 'court-paint',
        numeral: 'court-paint',
        edge: null,
      };
};
