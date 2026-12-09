import {
  type Guard,
  type PrefStore,
  readPref,
  type SetPref,
  useStoredPref,
  writePref,
} from '@sb/app';

// The web's PrefStore: JSON values in localStorage. A write re-renders
// same-tab readers through the emitter below and other tabs through the
// `storage` event. The parsing rules and the hook are @sb/app's.

/** Every device-local key is namespaced; see AGENTS.md for the list. */
export type StorageKey = `sb:${string}`;

const listeners = new Set<(key: string | null) => void>();

function emit(key: string | null) {
  for (const listener of listeners) listener(key);
}

function onStorage(event: StorageEvent) {
  if (event.storageArea === window.localStorage) emit(event.key);
}

export const webPrefs: PrefStore = {
  getString: (key) => window.localStorage.getItem(key) ?? undefined,
  set(key, value) {
    window.localStorage.setItem(key, value);
    emit(key);
  },
  remove(key) {
    window.localStorage.removeItem(key);
    emit(key);
  },
  getAllKeys: () => Object.keys(window.localStorage),
  subscribe(listener) {
    if (listeners.size === 0) window.addEventListener('storage', onStorage);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0)
        window.removeEventListener('storage', onStorage);
    };
  },
};

/** Read a stored value outside React. */
export const readStorage = <T>(
  key: StorageKey,
  fallback: T,
  validate?: Guard<T>
): T => readPref(webPrefs, key, fallback, validate);

/** Write (or with `undefined`, remove) a stored value outside React. */
export const writeStorage = <T>(key: StorageKey, value: T | undefined) =>
  writePref(webPrefs, key, value);

/**
 * `[value, setValue, remove]` for a JSON value in localStorage. The key may
 * change between renders. `defaultValue` is read once; `validate` guards
 * against stale shapes written by older builds.
 */
export const useLocalStorage = <T>(
  key: StorageKey,
  defaultValue: T,
  validate?: Guard<T>
): [T, SetPref<T>, () => void] =>
  useStoredPref(webPrefs, key, defaultValue, validate);
