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

/** The persister, on IndexedDB (its own database, beside @sb/sync's). Made
 *  when the app starts, never on import: the server renders the shell. */
export const createQueryPersister = (): Persister => {
  const store = createIdbStore('sb-query-cache');
  let latest: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    const client = latest;
    latest = null;
    if (!client) return;
    store
      .set(CACHE_KEY, client)
      .catch((error: unknown) =>
        console.warn('[query-cache] saving failed', error)
      );
  };
  return {
    persistClient: (client) => {
      latest = client;
      timer ??= setTimeout(save, SAVE_EVERY_MS);
    },
    restoreClient: () => store.get<PersistedClient>(CACHE_KEY),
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
    shouldDehydrateQuery: (query: Query) =>
      query.state.status === 'success' && isKeptQuery(query.queryKey),
  },
});
