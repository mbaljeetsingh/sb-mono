import { useCallback, useRef, useSyncExternalStore } from 'react';
import {
  parseJson,
  resolveStored,
  type StorageKey,
  type Validator,
} from '@/lib/stored-value';

// JSON values in localStorage, shared by every component reading the same key:
// a write re-renders same-tab readers through the emitter below and other tabs
// through the `storage` event.

const listeners = new Map<string, Set<() => void>>();
// Parsed values keyed by the raw string they came from, so a snapshot is the
// same reference until the stored text changes (useSyncExternalStore needs it).
const parsedCache = new Map<string, { raw: string; value: unknown }>();

function emit(key: string | null) {
  if (key === null) {
    for (const set of listeners.values())
      for (const listener of set) listener();
    return;
  }
  for (const listener of listeners.get(key) ?? []) listener();
}

function onStorage(event: StorageEvent) {
  if (event.storageArea === window.localStorage) emit(event.key);
}

function subscribe(key: string, listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  const set = listeners.get(key) ?? new Set();
  set.add(listener);
  listeners.set(key, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

function readParsed(key: string): unknown {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return undefined; // Storage blocked (private mode, sandboxed iframe).
  }
  if (raw === null) return undefined;
  const cached = parsedCache.get(key);
  if (cached?.raw === raw) return cached.value;
  const value = parseJson(raw);
  parsedCache.set(key, { raw, value });
  return value;
}

/** Read a stored value outside React. */
export function readStorage<T>(
  key: StorageKey,
  fallback: T,
  validate?: Validator<T>
): T {
  return resolveStored(readParsed(key), fallback, validate);
}

/** Write (or with `undefined`, remove) a stored value outside React. */
export function writeStorage<T>(key: StorageKey, value: T | undefined) {
  try {
    if (value === undefined) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error: unknown) {
    console.warn(`[storage] could not write ${key}`, error);
  }
  emit(key);
}

type SetValue<T> = (next: T | ((current: T) => T)) => void;

/**
 * `[value, setValue, remove]` for a JSON value in localStorage. The key may
 * change between renders (`sb:control-layout:${matchId}`). `defaultValue` is
 * read once; `validate` guards against stale shapes written by older builds.
 */
export function useLocalStorage<T>(
  key: StorageKey,
  defaultValue: T,
  validate?: Validator<T>
): [T, SetValue<T>, () => void] {
  const fallback = useRef(defaultValue).current;
  const validator = useRef(validate).current;

  const value = useSyncExternalStore(
    useCallback((listener: () => void) => subscribe(key, listener), [key]),
    () => readStorage(key, fallback, validator),
    () => fallback
  );

  const setValue = useCallback<SetValue<T>>(
    (next) => {
      const current = readStorage(key, fallback, validator);
      const resolved =
        typeof next === 'function'
          ? (next as (current: T) => T)(current)
          : next;
      writeStorage(key, resolved);
    },
    [key, fallback, validator]
  );

  const remove = useCallback(() => writeStorage(key, undefined), [key]);

  return [value, setValue, remove];
}
