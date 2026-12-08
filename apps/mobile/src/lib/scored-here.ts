import { storageKeys, type SyncClient } from '@sb/sync';

// Which device gets the court on /m/[id]: the one that created or scored the
// match (`sb:scored:{id}` in @sb/sync's store). Ids claimed this session are
// also kept in memory, so a create whose write failed still lands on the
// court.

const claimedThisSession = new Set<string>();

export async function isScoredHere(
  client: SyncClient,
  matchId: string
): Promise<boolean> {
  if (claimedThisSession.has(matchId)) return true;
  try {
    return (await client.store.get(storageKeys.scored(matchId))) != null;
  } catch (error: unknown) {
    console.warn('[scored-here] read failed', error);
    return false;
  }
}

/** Make a match this device's, before opening its court. */
export async function claimMatchHere(client: SyncClient, matchId: string) {
  claimedThisSession.add(matchId);
  await client
    .markCreated(matchId)
    .catch((error: unknown) =>
      console.warn('[scored-here] markCreated failed', error)
    );
}
