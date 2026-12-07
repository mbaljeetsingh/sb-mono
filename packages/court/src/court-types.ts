// Shared shapes for the Floor court. Geometry is in centimetres of the real
// court; the court layout maps it into one SVG view box per orientation.

import type { SideId } from '@sb/engine';

/** Every sport with a court drawing. The same union as the app's sport id;
 *  the engine types `sport` as a plain string, so callers holding one check
 *  it with `isCourtSport`. */
export const COURT_SPORTS = [
  'badminton',
  'tennis',
  'padel',
  'pickleball',
  'table-tennis',
  'squash',
] as const;

export type CourtSport = (typeof COURT_SPORTS)[number];

export const isCourtSport = (sport: string): sport is CourtSport =>
  (COURT_SPORTS as readonly string[]).includes(sport);

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Segment = { from: Point; to: Point };

/** A team's own court, as the player facing the net calls it. */
export type CourtSide = 'left' | 'right';

/** Which end of the drawing a team occupies: near is the bottom in portrait
 *  and the left in landscape (the end the scorer reads first). */
export type End = 'near' | 'far';

export type CourtOrientation = 'portrait' | 'landscape';

/** Where a player stands. Net sports: a service court at one end. Squash has
 *  one shared court: the server's box, or the back quarter the receiver
 *  stands in. */
export type Spot =
  | { kind: 'court'; end: End; court: CourtSide }
  | { kind: 'squash'; area: 'box' | 'back'; court: CourtSide };

/** A tap zone. Scoring awards the rally to a team's whole half; setup places
 *  a player in a service court. */
export type CourtZone =
  | { kind: 'half'; side: SideId }
  | { kind: 'box'; side: SideId; court: CourtSide };

export type CourtMode = 'setup' | 'scoring';
