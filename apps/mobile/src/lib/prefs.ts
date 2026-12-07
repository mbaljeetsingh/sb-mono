import { useMMKVString } from 'react-native-mmkv';

import { prefs } from './storage';

// Per-device preferences in MMKV, JSON like the web's localStorage keys
// (sb:last-format, sb:recent-players, sb:court-color…). Unreadable or
// mistyped values read as the fallback.

export const parsePref = <T>(
  raw: string | undefined,
  fallback: T,
  isValid: (value: unknown) => value is T
): T => {
  if (raw === undefined) return fallback;
  try {
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

export const readPref = <T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T
): T => parsePref(prefs.getString(key), fallback, isValid);

export const writePref = (key: string, value: unknown) =>
  prefs.set(key, JSON.stringify(value));

/** A preference that re-renders when any screen writes it. */
export function usePref<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T
): [T, (next: T) => void] {
  const [raw, setRaw] = useMMKVString(key, prefs);
  const value = parsePref(raw, fallback, isValid);
  return [value, (next: T) => setRaw(JSON.stringify(next))];
}

export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
export const isStringMap = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((id) => typeof id === 'string');
