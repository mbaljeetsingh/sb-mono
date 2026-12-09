/**
 * Device storage: two MMKV instances.
 *
 * - `prefs`: small synchronous reads at launch (sb:device-id, sb:theme), the
 *   native counterpart of the web app's localStorage keys, values JSON.
 * - `syncKv`: @sb/sync's KeyValueStore (sb:events:*, sb:tombstones:*,
 *   sb:scored:*), the counterpart of IndexedDB. Kept apart so its keys()
 *   listing never walks preferences.
 *
 * Why MMKV for the event log: writes are synchronous into a memory-mapped
 * file, so a point is in the kernel's page cache before append() returns and
 * survives the app being killed or crashing (the OS flushes the mapping).
 * What it does not promise is an fsync per write, so a whole-device power loss
 * in the instant after a tap could lose that tap; expo-sqlite would buy that at
 * the cost of an async bridge hop per write. Same choice as the owner's
 * kp-mono and dh-mono apps.
 */
import type { PrefStore } from '@sb/app';
import { createStringKvStore } from '@sb/sync';
import { createMMKV } from 'react-native-mmkv';

export const prefs = createMMKV({ id: 'sb-prefs' });

/** `prefs` as @sb/app's PrefStore: the shared hooks read and write it, and
 *  MMKV's change listener re-renders every reader of a key on a write. */
export const prefStore: PrefStore = {
  getString: (key) => prefs.getString(key),
  set: (key, value) => prefs.set(key, value),
  remove: (key) => {
    prefs.remove(key);
  },
  getAllKeys: () => prefs.getAllKeys(),
  subscribe: (listener) => {
    const sub = prefs.addOnValueChangedListener((key) => listener(key));
    return () => sub.remove();
  },
};

export const syncStore = createStringKvStore(createMMKV({ id: 'sb-sync' }));
