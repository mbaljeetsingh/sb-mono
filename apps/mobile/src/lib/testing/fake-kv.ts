import type { StringKv } from '../kv-store';

/** A Map-backed stand-in for an MMKV instance. */
export const fakeKv = (): StringKv & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => data.delete(key),
    getAllKeys: () => [...data.keys()],
  };
};
