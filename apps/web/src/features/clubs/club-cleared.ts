import { readStorage, writeStorage } from '@/hooks/use-local-storage';
import { playedTime } from '@/lib/club-players';

// Clearing the players, on setup's court or in Add result, is shared: both
// start from the club's latest match's players, and after a Clear both start
// empty instead, until a match is played after it. Per device.

const key = (clubId: string) => `sb:club-cleared:${clubId}` as const;

export const markClubCleared = (clubId: string) =>
  writeStorage(key(clubId), new Date().toISOString());

/** Cleared on this device since this match was played. */
export function isClearedSince(
  clubId: string,
  match: { ended_at: string | null; updated_at: string }
): boolean {
  const at = readStorage<unknown>(key(clubId), null);
  return (
    typeof at === 'string' && Date.parse(at) > Date.parse(playedTime(match))
  );
}
