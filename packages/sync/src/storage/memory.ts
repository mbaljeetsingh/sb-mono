import type { KeyValueStore } from '../types';

/** In-memory `KeyValueStore` — tests, SSR, and a fallback when IndexedDB is
 *  unavailable. Values are cloned on the way in and out, like IndexedDB does,
 *  so callers can't mutate stored state by reference. */
export const createMemoryStore = (
  initial: Record<string, unknown> = {}
): KeyValueStore & { dump(): Record<string, unknown> } => {
  const data = new Map<string, unknown>(
    Object.entries(initial).map(([k, v]) => [k, structuredClone(v)])
  );
  return {
    get: async <T>(key: string) =>
      data.has(key) ? (structuredClone(data.get(key)) as T) : undefined,
    set: async (key, value) => {
      data.set(key, structuredClone(value));
    },
    del: async (key) => {
      data.delete(key);
    },
    keys: async () => [...data.keys()],
    dump: () => Object.fromEntries(data),
  };
};
