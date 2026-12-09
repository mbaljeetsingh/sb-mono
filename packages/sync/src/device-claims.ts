import type { SyncClient } from './client';

/**
 * Claims this device's anonymous matches for the signed-in account, and
 * keeps trying: at sign-in, at launch with a saved session, and whenever
 * the device comes back online while signed in. A claim that failed offline
 * would otherwise leave those matches on this device only until the next
 * sign-in. Safe to repeat: only rows still unowned change.
 */
export function watchDeviceClaims(
  client: SyncClient,
  {
    isSignedIn,
    onClaimed,
  }: { isSignedIn: () => boolean; onClaimed: (count: number) => void }
) {
  let inFlight: Promise<void> | null = null;
  const claimNow = (): Promise<void> => {
    inFlight ??= client
      .claimAnonymousMatches()
      .then((count) => {
        if (count > 0) onClaimed(count);
      })
      .catch((error: unknown) =>
        console.warn('[sync] claiming device matches', error)
      )
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };
  const stop = client.connectivity.subscribe((isOnline) => {
    if (isOnline && isSignedIn()) void claimNow();
  });
  return { claimNow, stop };
}
