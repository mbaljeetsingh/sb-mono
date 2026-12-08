import { createStore, del, get, keys, set } from 'idb-keyval';
import type { KeyValueStore } from '../types';

/**
 * IndexedDB-backed `KeyValueStore` (via idb-keyval). Durable through tab
 * crashes, large quota, async — the event log must survive venue WiFi.
 * Defaults to idb-keyval's own database (`keyval-store`); pass names to
 * isolate a store.
 */
export const createIdbStore = (
  dbName?: string,
  storeName = 'keyval'
): KeyValueStore => {
  const store = dbName ? createStore(dbName, storeName) : undefined;
  return {
    get: <T>(key: string) => get<T>(key, store),
    set: (key, value) => set(key, value, store),
    del: (key) => del(key, store),
    keys: async () =>
      (await keys(store)).filter((k): k is string => typeof k === 'string'),
  };
};
