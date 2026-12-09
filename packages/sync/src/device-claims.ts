import type { SyncClient } from './client';

const FIRST_RETRY_MS = 15_000;
const MAX_RETRY_MS = 10 * 60_000;

/**
 * Claims this device's anonymous matches for the signed-in account, and
 * keeps at it until a claim goes through: call `claimNow` at sign-in and at
 * launch with a saved session. A failed claim (offline, a server that can't
 * be reached on joined-but-dead venue wifi, an access token not yet
 * refreshed after sleep) is retried on a backoff timer, on reconnecting and
 * when `retryIfFailed` is called (the app calls it on a token refresh).
 * Each claim belongs to one account: one started for a user who has since
 * signed out reports nothing. Safe to repeat: only unowned rows change.
 */
export function watchDeviceClaims(
  client: SyncClient,
  {
    currentUserId,
    onClaimed,
  }: {
    currentUserId: () => string | null;
    onClaimed: (count: number) => void;
  }
) {
  let inFlight: { userId: string; done: Promise<void> } | null = null;
  let failedFor: string | null = null;
  let retryMs = FIRST_RETRY_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const scheduleRetry = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void retryIfFailed(), retryMs);
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
  };

  const claimNow = (): Promise<void> => {
    const userId = currentUserId();
    if (!userId) return Promise.resolve();
    if (inFlight?.userId === userId) return inFlight.done;
    const done = client
      .claimAnonymousMatches()
      .then((count) => {
        if (currentUserId() !== userId) return;
        failedFor = null;
        retryMs = FIRST_RETRY_MS;
        clearTimeout(timer);
        if (count > 0) onClaimed(count);
      })
      .catch((error: unknown) => {
        console.warn('[sync] claiming device matches', error);
        if (currentUserId() !== userId) return;
        failedFor = userId;
        scheduleRetry();
      })
      .finally(() => {
        if (inFlight?.done === done) inFlight = null;
      });
    inFlight = { userId, done };
    return done;
  };

  /** Claim again only if the last claim for the signed-in user failed. */
  const retryIfFailed = (): Promise<void> => {
    const userId = currentUserId();
    if (!userId || failedFor !== userId) return Promise.resolve();
    return claimNow();
  };

  const unsubscribe = client.connectivity.subscribe((isOnline) => {
    if (isOnline) void retryIfFailed();
  });

  return {
    claimNow,
    retryIfFailed,
    stop: () => {
      clearTimeout(timer);
      unsubscribe();
    },
  };
}
