import { readStorage, writeStorage } from '@/hooks/use-local-storage';

// Clearing the players, on setup's court or in Add result, is shared: both
// start from the club's latest match's players, and after a Clear both start
// empty instead, until another match is played. Kept as the id of the match
// whose players were cleared, so no clocks are compared. Per device.

const key = (clubId: string) => `sb:club-cleared:${clubId}` as const;

/** Clear the players of this match (the club's latest) here. */
export const markClubCleared = (clubId: string, matchId: string | undefined) =>
  writeStorage(key(clubId), matchId ?? null);

/** This match's players were cleared here, and none was played since. */
export const isClearedFor = (clubId: string, matchId: string): boolean =>
  readStorage<unknown>(key(clubId), null) === matchId;
