import type { SportPresetId } from '@sb/engine';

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
