import type { KeyValueStore } from '@sb/sync';
import { createIdbStore } from '@sb/sync/idb';
import type { Query } from '@tanstack/react-query';
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';

// The server data the app has already loaded (history, clubs, the profile),
// kept on the device so those pages still show offline, as they were last
// seen. Live match data isn't here: @sb/sync keeps that.

/** How long a saved copy is shown before it counts as too old. */
export const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const CACHE_KEY = 'sb:query-cache';
/** Saves at most this often: a page load changes many queries at once. */
const SAVE_EVERY_MS = 1_000;

/** The queries worth showing offline, by their key's first two parts. Not
 *  the owner's join key or a join check (secrets and one-off answers), nor
 *  render or overlay data. */
const KEPT: Record<string, readonly string[] | 'all'> = {
  matches: 'all',
  profile: 'all',
  clubs: ['mine', 'run', 'detail', 'matches', 'latest', 'links', 'memberships'],
};

export const isKeptQuery = (queryKey: readonly unknown[]): boolean => {
  const [area, kind] = queryKey;
  const kept = typeof area === 'string' ? KEPT[area] : undefined;
  if (!kept) return false;
  return kept === 'all' || (typeof kind === 'string' && kept.includes(kind));
};

/** The key prefixes of the kept queries. They stay in memory as long as
 *  their copy is kept (`query-client.ts`): one dropped from memory sooner
 *  would be dropped from the copy too. */
export const keptKeyPrefixes = (): string[][] =>
  Object.entries(KEPT).flatMap(([area, kinds]) =>
    kinds === 'all' ? [[area]] : kinds.map((kind) => [area, kind])
  );

/**
 * Whether a query goes into the saved copy: a kept one that has data,
 * loaded within the max age. A refresh that failed still has the data it
 * loaded before (the copy is what such a page falls back on). And every
 * save restamps the copy as a whole, so without the age here a page loaded
 * once would be kept for as long as the app is opened every week.
 */
export const isSavedQuery = (
  query: Pick<Query, 'queryKey' | 'state'>,
  now = Date.now()
): boolean =>
  isKeptQuery(query.queryKey) &&
  query.state.data !== undefined &&
  now - query.state.dataUpdatedAt < PERSIST_MAX_AGE_MS;

/** A query whose refresh failed is saved as the data it has: restored, it
 *  shows as loaded and is read again when it can be. */
export const asLoaded = (client: PersistedClient): PersistedClient => ({
  ...client,
  clientState: {
    ...client.clientState,
    queries: client.clientState.queries.map((query) =>
      query.state.status === 'error'
        ? {
            ...query,
            state: {
              ...query.state,
              status: 'success' as const,
              error: null,
              fetchFailureCount: 0,
              fetchFailureReason: null,
            },
          }
        : query
    ),
  },
});

/** Whose pages the copy holds. An account's history and clubs must not show
 *  once it is signed out, here or (the session revoked while the app was
 *  closed) from another device. */
export type CacheOwner = {
  /** Resolves once it is known who is signed in on this device. */
  whenKnown: () => Promise<void>;
  userId: () => string | null;
};

/** The copy as stored: the cache, and the account it was loaded as. */
type SavedCache = { userId: string | null; client: PersistedClient };

/** The persister, on IndexedDB (its own database, beside @sb/sync's). Made
 *  when the app starts, never on import: the server renders the shell. */
export const createQueryPersister = (
  owner: CacheOwner,
  store: KeyValueStore = createIdbStore('sb-query-cache')
): Persister => {
  let latest: SavedCache | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    const saved = latest;
    latest = null;
    if (!saved) return;
    store
      .set(CACHE_KEY, { ...saved, client: asLoaded(saved.client) })
      .catch((error: unknown) =>
        console.warn('[query-cache] saving failed', error)
      );
  };
  return {
    persistClient: (client) => {
      latest = { userId: owner.userId(), client };
      timer ??= setTimeout(save, SAVE_EVERY_MS);
    },
    restoreClient: async () => {
      const [saved] = await Promise.all([
        store.get<Partial<SavedCache>>(CACHE_KEY),
        owner.whenKnown(),
      ]);
      if (!saved) return undefined;
      // Another account's pages, or a copy from before copies had an owner:
      // not shown, and not kept.
      if (!saved.client || saved.userId !== owner.userId()) {
        await store.del(CACHE_KEY);
        return undefined;
      }
      return saved.client;
    },
    removeClient: async () => {
      latest = null;
      if (timer) clearTimeout(timer);
      timer = null;
      await store.del(CACHE_KEY);
    },
  };
};

export const persistOptions = (
  persister: Persister
): Omit<PersistQueryClientOptions, 'queryClient'> => ({
  persister,
  maxAge: PERSIST_MAX_AGE_MS,
  // A new release may read the data differently: it starts from the server.
  buster: __APP_VERSION__,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) => isSavedQuery(query),
  },
});
