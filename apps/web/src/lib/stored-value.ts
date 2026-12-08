// Parsing for JSON values in localStorage, kept pure so the rules are testable
// without a browser. Bound to React in hooks/use-local-storage.ts.

/** Every device-local key is namespaced; see AGENTS.md for the list. */
export type StorageKey = `sb:${string}`;

export type Validator<T> = (value: unknown) => value is T;

const UNPARSEABLE = Symbol('unparseable');

export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return UNPARSEABLE;
  }
}

/**
 * The stored value, or `fallback` when the key is absent, isn't JSON, or fails
 * `validate`. A stored literal `null` is a value like any other: pass a
 * validator if `null` would break the caller.
 */
export function resolveStored<T>(
  parsed: unknown,
  fallback: T,
  validate?: Validator<T>
): T {
  if (parsed === UNPARSEABLE || parsed === undefined) return fallback;
  if (validate && !validate(parsed)) return fallback;
  return parsed as T;
}
