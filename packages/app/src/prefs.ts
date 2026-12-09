// Per-device preferences: JSON values under `sb:` keys, in localStorage on
// the web and MMKV in the Expo app. Each app hands its store in as a
// PrefStore; the parsing rules live here once.

/** A synchronous string store that says when a key changes. */
export interface PrefStore {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
  getAllKeys(): string[];
  /** Calls back with the key that changed, or null when any may have. */
  subscribe(listener: (key: string | null) => void): () => void;
}

export type Guard<T> = (value: unknown) => value is T;

const UNPARSEABLE = Symbol('unparseable');

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return UNPARSEABLE;
  }
};

/**
 * A stored value, or `fallback` when the key is absent, isn't JSON or fails
 * `isValid`. A stored literal `null` is a value like any other: pass a guard
 * if `null` would break the caller.
 */
export function parsePref<T>(
  raw: string | undefined,
  fallback: T,
  isValid?: Guard<T>
): T {
  if (raw === undefined) return fallback;
  const value = parseJson(raw);
  if (value === UNPARSEABLE) return fallback;
  if (isValid && !isValid(value)) return fallback;
  return value as T;
}

const safeGet = (store: PrefStore, key: string): string | undefined => {
  try {
    return store.getString(key);
  } catch {
    return undefined; // Storage blocked (private mode, sandboxed iframe).
  }
};

export const readPref = <T>(
  store: PrefStore,
  key: string,
  fallback: T,
  isValid?: Guard<T>
): T => parsePref(safeGet(store, key), fallback, isValid);

/** Write a value as JSON, or with `undefined`, remove it. */
export function writePref(store: PrefStore, key: string, value: unknown): void {
  try {
    if (value === undefined) store.remove(key);
    else store.set(key, JSON.stringify(value));
  } catch (error: unknown) {
    console.warn(`[prefs] could not write ${key}`, error);
  }
}

/** The raw text of a key, for change detection without parsing. */
export const rawPref = safeGet;

export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';

export const isStringMap = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((id) => typeof id === 'string');
