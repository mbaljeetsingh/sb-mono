import type { KeyValueStore } from '../types';

/** A synchronous string store: an MMKV instance, localStorage behind a thin
 *  wrapper, or a Map in tests. */
export interface StringKv {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): boolean;
  getAllKeys(): string[];
}

/**
 * The sync `KeyValueStore` (event log, tombstones, scored flags) over a
 * string store. Values are stored as JSON, so every `get` hands back a
 * fresh copy, as IndexedDB's structured clone does. The backend is
 * synchronous and the seam async: calls resolve at once, and a throw
 * becomes a rejection.
 */
export const createStringKvStore = (kv: StringKv): KeyValueStore => ({
  async get<T>(key: string) {
    const raw = kv.getString(key);
    return raw === undefined ? undefined : (JSON.parse(raw) as T);
  },
  async set(key, value) {
    if (value === undefined) kv.remove(key);
    else kv.set(key, JSON.stringify(value));
  },
  async del(key) {
    kv.remove(key);
  },
  async keys() {
    return kv.getAllKeys();
  },
});

/** A Map-backed StringKv for tests. */
export const createMemoryStringKv = (): StringKv & {
  data: Map<string, string>;
} => {
  const data = new Map<string, string>();
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => data.delete(key),
    getAllKeys: () => [...data.keys()],
  };
};
