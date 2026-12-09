import { getPreset } from '@sb/engine';
import type { SportId } from './last-format';

// Sport identity for both apps: the display metadata and the preset → sport
// mapping. The engine registry types `sport` as a plain string; SportId is
// the closed union of the sports the apps score.

export type SportMeta = {
  id: SportId;
  label: string;
  /** Short format hint shown under the label in a sport picker. */
  preset: string;
  /** Every sport here ships a preset, a court and a scoring surface; the
   *  flag lets a sport be held back mid-development without deleting it. */
  enabled: boolean;
};

/** Every sport, in the order setup offers them. */
export const SPORTS: readonly SportMeta[] = [
  { id: 'badminton', label: 'Badminton', preset: '21pt BWF', enabled: true },
  {
    id: 'table-tennis',
    label: 'Table tennis',
    preset: '11pt, BO5',
    enabled: true,
  },
  { id: 'tennis', label: 'Tennis', preset: 'Sets + tiebreak', enabled: true },
  {
    id: 'pickleball',
    label: 'Pickleball',
    preset: 'Side-out to 11',
    enabled: true,
  },
  { id: 'padel', label: 'Padel', preset: 'Sets · doubles', enabled: true },
  { id: 'squash', label: 'Squash', preset: 'PAR to 11, BO5', enabled: true },
];

/** The sport's name as people say it ("Table tennis"); "Match" if unknown. */
export const sportLabel = (sport: string): string =>
  SPORTS.find((s) => s.id === sport)?.label ?? 'Match';

/** A registry sport string as a SportId; badminton for anything unknown. */
export const toSportId = (sport: string): SportId =>
  SPORTS.find((s) => s.id === sport)?.id ?? 'badminton';

/**
 * A `matches.sport_preset` value ("badminton-21") as its SportId. Unknown
 * values fall back to badminton, the default preset, so a stale row still
 * renders an icon instead of a hole.
 */
export const sportIdFromPreset = (preset: string | null | undefined): SportId =>
  toSportId(getPreset(preset).sport);

/** The preset's name from the registry ("Badminton 21"), never the raw id. */
export const presetDisplayName = (preset: string | null | undefined): string =>
  preset ? getPreset(preset).displayName : '';
