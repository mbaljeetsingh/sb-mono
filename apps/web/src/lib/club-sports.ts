import { canTypeResult, getPreset } from '@sb/engine';
import { formatForSport, SPORTS, type SportId } from '@sb/sync';

// The sports a club plays (`clubs.sports`). Kept in setup's order, so the
// first is the club's default (Score live starts on it).

const KNOWN = new Set<string>(SPORTS.map((s) => s.id));

/** Known sport ids, once each, in setup's order; badminton if none. */
export function readClubSports(value: readonly string[] | null): SportId[] {
  const picked = new Set((value ?? []).filter((id) => KNOWN.has(id)));
  const sports = SPORTS.map((s) => s.id).filter((id) => picked.has(id));
  return sports.length ? sports : ['badminton'];
}

/** The sports whose result can be typed in (not the set-scored ones). */
export const typeableSports = (sports: readonly SportId[]): SportId[] =>
  sports.filter((sport) =>
    canTypeResult(getPreset(formatForSport(sport, true).preset).config)
  );
