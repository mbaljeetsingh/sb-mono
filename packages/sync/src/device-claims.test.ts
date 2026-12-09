import { describe, expect, it, vi } from 'vite-plus/test';
import type { SyncClient } from './client';
import { watchDeviceClaims } from './device-claims';
import type { Connectivity } from './types';

function fakeClient(claimed: number[]) {
  let listener: ((isOnline: boolean) => void) | undefined;
  const connectivity: Connectivity = {
    isOnline: () => true,
    subscribe: (l) => {
      listener = l;
      return () => (listener = undefined);
    },
  };
  const claimAnonymousMatches = vi.fn(async () => claimed.shift() ?? 0);
  const client = {
    connectivity,
    claimAnonymousMatches,
  } as unknown as SyncClient;
  return { client, claimAnonymousMatches, goOnline: () => listener?.(true) };
}

describe('watchDeviceClaims', () => {
  it('reports what a claim took, and only when it took something', async () => {
    const { client } = fakeClient([2, 0]);
    const onClaimed = vi.fn();
    const watch = watchDeviceClaims(client, {
      isSignedIn: () => true,
      onClaimed,
    });
    await watch.claimNow();
    await watch.claimNow();
    expect(onClaimed).toHaveBeenCalledTimes(1);
    expect(onClaimed).toHaveBeenCalledWith(2);
  });

  it('runs one claim at a time', async () => {
    const { client, claimAnonymousMatches } = fakeClient([1]);
    const watch = watchDeviceClaims(client, {
      isSignedIn: () => true,
      onClaimed: () => undefined,
    });
    await Promise.all([watch.claimNow(), watch.claimNow()]);
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(1);
  });

  it('retries on reconnect only while signed in', async () => {
    const { client, claimAnonymousMatches, goOnline } = fakeClient([]);
    let signedIn = false;
    const watch = watchDeviceClaims(client, {
      isSignedIn: () => signedIn,
      onClaimed: () => undefined,
    });
    goOnline();
    expect(claimAnonymousMatches).not.toHaveBeenCalled();
    signedIn = true;
    goOnline();
    await Promise.resolve();
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(1);
    watch.stop();
  });
});
