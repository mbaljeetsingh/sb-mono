import { useCallback, useRef, useSyncExternalStore } from 'react';
import { usePlatform } from './platform';
import {
  type Guard,
  type PrefStore,
  parsePref,
  rawPref,
  readPref,
  writePref,
} from './prefs';

export type SetPref<T> = (next: T | ((current: T) => T)) => void;

/**
 * `[value, setValue, remove]` for a JSON preference in a given store. Every
 * reader of a key re-renders when any of them writes it. `fallback` and
 * `isValid` are read once; the key may change between renders. `setValue`
 * takes a function of the current value, so quick repeated writes never act
 * on a stale one.
 */
export function useStoredPref<T>(
  store: PrefStore,
  key: string,
  fallback: T,
  isValid?: Guard<T>
): [T, SetPref<T>, () => void] {
  const initial = useRef({ fallback, isValid }).current;
  // The parsed value for the raw text it came from, so a snapshot keeps its
  // reference until the stored text changes (useSyncExternalStore needs it).
  const cache = useRef<{ key: string; raw: string | undefined; value: T }>(
    null
  );

  const subscribe = useCallback(
    (onChange: () => void) =>
      store.subscribe((changed) => {
        if (changed === null || changed === key) onChange();
      }),
    [store, key]
  );
  const getSnapshot = () => {
    const raw = rawPref(store, key);
    const hit = cache.current;
    if (hit && hit.key === key && hit.raw === raw) return hit.value;
    const value = parsePref(raw, initial.fallback, initial.isValid);
    cache.current = { key, raw, value };
    return value;
  };
  const value = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => initial.fallback
  );

  const setValue = useCallback<SetPref<T>>(
    (next) => {
      const resolved =
        typeof next === 'function'
          ? (next as (current: T) => T)(
              readPref(store, key, initial.fallback, initial.isValid)
            )
          : next;
      writePref(store, key, resolved);
    },
    [store, key, initial]
  );
  const remove = useCallback(
    () => writePref(store, key, undefined),
    [store, key]
  );
  return [value, setValue, remove];
}

/** A preference in the app's own store (the PlatformProvider's). */
export function usePref<T>(
  key: string,
  fallback: T,
  isValid?: Guard<T>
): [T, SetPref<T>, () => void] {
  return useStoredPref(usePlatform().prefs, key, fallback, isValid);
}
