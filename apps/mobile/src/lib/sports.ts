/**
 * The sports /new offers, in apps/app's order (apps/app/lib/sports.ts). Padel
 * has no singles format; squash is modelled as singles only.
 */
export type SportId =
  'badminton' | 'table-tennis' | 'tennis' | 'pickleball' | 'padel' | 'squash';

export type SportMeta = {
  id: SportId;
  label: string;
  doublesOnly?: boolean;
  singlesOnly?: boolean;
};

export const SPORTS: readonly SportMeta[] = [
  { id: 'badminton', label: 'Badminton' },
  { id: 'table-tennis', label: 'Table tennis' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'pickleball', label: 'Pickleball' },
  { id: 'padel', label: 'Padel', doublesOnly: true },
  { id: 'squash', label: 'Squash', singlesOnly: true },
];

export const sportMeta = (id: string): SportMeta | undefined =>
  SPORTS.find((s) => s.id === id);

/** Doubles as the sport allows it: forced on for padel, off for squash. */
export const legalDoubles = (sport: SportId, wanted: boolean): boolean => {
  const meta = sportMeta(sport);
  if (meta?.doublesOnly) return true;
  if (meta?.singlesOnly) return false;
  return wanted;
};
