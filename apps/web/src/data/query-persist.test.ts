import { createMemoryStore } from '@sb/sync';
import { QueryClient, dehydrate } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import {
  PERSIST_MAX_AGE_MS,
  asLoaded,
  createQueryPersister,
  isKeptQuery,
  isSavedQuery,
  keptKeyPrefixes,
} from './query-persist';
import { queryKeys } from './query-keys';

describe('isKeptQuery', () => {
  it('keeps what history, clubs and the profile show', () => {
    for (const key of [
      queryKeys.matches.owned('u1'),
      queryKeys.matches.device(),
      queryKeys.matches.summaries(['m1']),
      queryKeys.profile.all,
      queryKeys.clubs.detail('c1'),
      queryKeys.clubs.matches('c1'),
      queryKeys.clubs.latest('c1'),
      queryKeys.clubs.mine('u1'),
      queryKeys.clubs.run('u1'),
    ])
      expect(isKeptQuery(key), key.join('/')).toBe(true);
  });

  it("doesn't keep the owner's join key or one-off answers", () => {
    expect(isKeptQuery(queryKeys.clubs.joinKey('c1'))).toBe(false);
    expect(isKeptQuery(queryKeys.clubs.joinCheck('c1', 'k'))).toBe(false);
    expect(isKeptQuery(queryKeys.dynamicUrls.list('u1'))).toBe(false);
    expect(isKeptQuery(queryKeys.render.replayEvents('m1'))).toBe(false);
    expect(isKeptQuery(queryKeys.device.queuedMatches())).toBe(false);
    expect(isKeptQuery(['something-else'])).toBe(false);
  });

  it('names every kept query by a key prefix', () => {
    expect(keptKeyPrefixes()).toContainEqual(['matches']);
    expect(keptKeyPrefixes()).toContainEqual(['clubs', 'detail']);
    expect(keptKeyPrefixes()).not.toContainEqual(['clubs']);
  });
});

const NOW = Date.parse('2026-12-13T12:00:00Z');
const KEY = queryKeys.matches.owned('u1');

/** A cache holding one query, as the app's client is set up. */
const clientWith = async (
  queryKey: readonly unknown[],
  { failsAfter = false } = {}
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await client.fetchQuery({ queryKey, queryFn: () => ['m1'] });
  if (failsAfter) {
    await client
      .fetchQuery({
        queryKey,
        queryFn: () => Promise.reject(new Error('offline')),
        staleTime: 0,
      })
      .catch(() => undefined);
  }
  return client;
};

describe('isSavedQuery', () => {
  afterEach(() => vi.useRealTimers());

  it('saves a query whose refresh failed, with the data it has', async () => {
    const client = await clientWith(KEY, { failsAfter: true });
    const [query] = client.getQueryCache().getAll();
    expect(query?.state).toMatchObject({ status: 'error', data: ['m1'] });
    expect(isSavedQuery(query!)).toBe(true);
  });

  it("doesn't save a query that never loaded, or isn't kept", async () => {
    const kept = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    await kept
      .fetchQuery({ queryKey: KEY, queryFn: () => Promise.reject(new Error()) })
      .catch(() => undefined);
    expect(isSavedQuery(kept.getQueryCache().getAll()[0]!)).toBe(false);

    const other = await clientWith(queryKeys.dynamicUrls.list('u1'));
    expect(isSavedQuery(other.getQueryCache().getAll()[0]!)).toBe(false);
  });

  it('lets a copy age out, however often the cache is saved since', async () => {
    vi.useFakeTimers({ now: NOW });
    const client = await clientWith(KEY);
    const [query] = client.getQueryCache().getAll();
    expect(isSavedQuery(query!, NOW + PERSIST_MAX_AGE_MS - 1)).toBe(true);
    expect(isSavedQuery(query!, NOW + PERSIST_MAX_AGE_MS)).toBe(false);
  });
});

const persisted = (client: QueryClient): PersistedClient => ({
  buster: '',
  timestamp: NOW,
  clientState: dehydrate(client, {
    shouldDehydrateQuery: (query) => isSavedQuery(query),
  }),
});

describe('the saved copy', () => {
  afterEach(() => vi.useRealTimers());

  it('restores a failed refresh as loaded', async () => {
    const saved = asLoaded(
      persisted(await clientWith(KEY, { failsAfter: true }))
    );
    expect(saved.clientState.queries[0]?.state).toMatchObject({
      status: 'success',
      data: ['m1'],
      error: null,
      fetchFailureReason: null,
    });
  });

  const savedAs = async (userId: string | null) => {
    vi.useFakeTimers();
    const store = createMemoryStore();
    let current = userId;
    const persister = createQueryPersister(
      { whenKnown: () => Promise.resolve(), userId: () => current },
      store
    );
    await persister.persistClient(persisted(await clientWith(KEY)));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await store.keys()).toHaveLength(1);
    return {
      store,
      persister,
      signInAs: (next: string | null) => {
        current = next;
      },
    };
  };

  it('comes back for the account it was loaded as', async () => {
    const { persister } = await savedAs('u1');
    const restored = await persister.restoreClient();
    expect(restored?.clientState.queries).toHaveLength(1);
  });

  it('is dropped once that account is signed out', async () => {
    const { persister, store, signInAs } = await savedAs('u1');
    signInAs(null);
    expect(await persister.restoreClient()).toBeUndefined();
    expect(await store.keys()).toEqual([]);
  });

  it('is dropped for another account', async () => {
    const { persister, store, signInAs } = await savedAs('u1');
    signInAs('u2');
    expect(await persister.restoreClient()).toBeUndefined();
    expect(await store.keys()).toEqual([]);
  });

  it("waits to know who is signed in before it's read", async () => {
    const store = createMemoryStore();
    let current: string | null = null;
    let known = () => {};
    const whenKnown = new Promise<void>((resolve) => {
      known = resolve;
    });
    await store.set('sb:query-cache', {
      userId: 'u1',
      client: persisted(await clientWith(KEY)),
    });
    const persister = createQueryPersister(
      { whenKnown: () => whenKnown, userId: () => current },
      store
    );
    const restoring = persister.restoreClient();
    current = 'u1';
    known();
    expect((await restoring)?.clientState.queries).toHaveLength(1);
  });
});
