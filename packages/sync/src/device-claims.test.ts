import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import type { SyncClient } from './client';
import { watchDeviceClaims } from './device-claims';
import type { Connectivity } from './types';

// Each answer is a count, or an Error for a claim that fails.
function fakeClient(answers: (number | Error)[]) {
  let listener: ((isOnline: boolean) => void) | undefined;
  const connectivity: Connectivity = {
    isOnline: () => true,
    subscribe: (l) => {
      listener = l;
      return () => (listener = undefined);
    },
  };
  const claimAnonymousMatches = vi.fn(async () => {
    const answer = answers.shift() ?? 0;
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const client = {
    connectivity,
    claimAnonymousMatches,
  } as unknown as SyncClient;
  return { client, claimAnonymousMatches, goOnline: () => listener?.(true) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('watchDeviceClaims', () => {
  it('reports what a claim took, and only when it took something', async () => {
    const { client } = fakeClient([2, 0]);
    const onClaimed = vi.fn();
    const watch = watchDeviceClaims(client, {
      currentUserId: () => 'u1',
      onClaimed,
    });
    await watch.claimNow();
    await watch.claimNow();
    expect(onClaimed).toHaveBeenCalledTimes(1);
    expect(onClaimed).toHaveBeenCalledWith(2);
    watch.stop();
  });

  it('runs one claim at a time per account', async () => {
    const { client, claimAnonymousMatches } = fakeClient([1]);
    const watch = watchDeviceClaims(client, {
      currentUserId: () => 'u1',
      onClaimed: () => undefined,
    });
    await Promise.all([watch.claimNow(), watch.claimNow()]);
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it('does nothing signed out', async () => {
    const { client, claimAnonymousMatches } = fakeClient([1]);
    const watch = watchDeviceClaims(client, {
      currentUserId: () => null,
      onClaimed: () => undefined,
    });
    await watch.claimNow();
    expect(claimAnonymousMatches).not.toHaveBeenCalled();
    watch.stop();
  });

  it('retries a failed claim on a timer, though the device never went offline', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client, claimAnonymousMatches } = fakeClient([new Error('503'), 1]);
    const onClaimed = vi.fn();
    const watch = watchDeviceClaims(client, {
      currentUserId: () => 'u1',
      onClaimed,
    });
    await watch.claimNow();
    expect(onClaimed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(2);
    expect(onClaimed).toHaveBeenCalledWith(1);
    watch.stop();
  });

  it('retries on reconnect and on request only after a failure', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client, claimAnonymousMatches, goOnline } = fakeClient([
      0,
      new Error('401'),
      1,
    ]);
    const watch = watchDeviceClaims(client, {
      currentUserId: () => 'u1',
      onClaimed: () => undefined,
    });
    await watch.claimNow();
    goOnline();
    await watch.retryIfFailed();
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(1);
    await watch.claimNow(); // fails
    goOnline();
    await flush();
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(3);
    watch.stop();
  });

  it("drops a claim's result once its account has signed out", async () => {
    let user: string | null = 'u1';
    const pending: ((n: number) => void)[] = [];
    const claimAnonymousMatches = vi.fn(
      () => new Promise<number>((resolve) => pending.push(resolve))
    );
    const client = {
      connectivity: { isOnline: () => true, subscribe: () => () => undefined },
      claimAnonymousMatches,
    } as unknown as SyncClient;
    const onClaimed = vi.fn();
    const watch = watchDeviceClaims(client, {
      currentUserId: () => user,
      onClaimed,
    });
    const first = watch.claimNow();
    user = 'u2';
    void watch.claimNow(); // a new account starts its own claim
    expect(claimAnonymousMatches).toHaveBeenCalledTimes(2);
    user = null;
    pending[0]?.(1);
    await first;
    expect(onClaimed).not.toHaveBeenCalled();
    watch.stop();
  });
});
