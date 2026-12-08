import type { SportId } from '@sb/sync';

/** The sports setup offers, in the web's order, with their labels. Padel
 *  has no singles format; squash is modelled as singles only (the rule
 *  itself is @sb/engine's `legalDoubles`). */
export type { SportId };

export type SportMeta = { id: SportId; label: string };

export const SPORTS: readonly SportMeta[] = [
  { id: 'badminton', label: 'Badminton' },
  { id: 'table-tennis', label: 'Table tennis' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'pickleball', label: 'Pickleball' },
  { id: 'padel', label: 'Padel' },
  { id: 'squash', label: 'Squash' },
];

export const sportLabel = (id: string): string =>
  SPORTS.find((s) => s.id === id)?.label ?? 'Match';

/** A preset's sport as a SportId; badminton for anything unknown. */
export const sportOf = (sport: string): SportId =>
  SPORTS.find((s) => s.id === sport)?.id ?? 'badminton';
