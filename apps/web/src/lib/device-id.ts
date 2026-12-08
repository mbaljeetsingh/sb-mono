import { parseJson } from '@/lib/stored-value';
import { ulid } from 'ulid';

const KEY = 'sb:device-id';

/**
 * Stable per-browser id (`sb:device-id`), stamped on every event and used for
 * the active-scorer lock. Read synchronously at startup, so it lives in
 * localStorage rather than IndexedDB. Falls back to a per-session id when
 * storage is blocked (private modes, locked-down webviews).
 */
export function getDeviceId(): string {
  try {
    const stored = parseJson(window.localStorage.getItem(KEY) ?? '');
    if (typeof stored === 'string' && stored) return stored;
    const id = ulid();
    window.localStorage.setItem(KEY, JSON.stringify(id));
    return id;
  } catch {
    return ulid();
  }
}
