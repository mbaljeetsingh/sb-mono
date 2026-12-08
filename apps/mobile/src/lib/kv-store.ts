import type { KeyValueStore } from '@sb/sync';

/** The slice of an MMKV instance the store needs (a Map-backed fake in tests). */
export interface StringKv {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): boolean;
  getAllKeys(): string[];
}

/**
 * @sb/sync's `KeyValueStore` (event log, tombstones, scored flags) over MMKV.
 *
 * Values are stored as JSON, so every `get` hands back a fresh copy, as
 * IndexedDB's structured clone does on the web. MMKV is synchronous; the seam
 * is async, so calls resolve at once, and a throw becomes a rejection.
 */
export const createKvStore = (kv: StringKv): KeyValueStore => ({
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
