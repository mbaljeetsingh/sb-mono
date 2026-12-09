import { loadDeviceId } from '@sb/sync';
import { ulid } from 'ulid';

/**
 * Stable per-browser id (`sb:device-id`), stamped on every event and used for
 * the active-scorer lock. Read synchronously at startup, so it lives in
 * localStorage rather than IndexedDB. Falls back to a per-session id when
 * storage is blocked (private modes, locked-down webviews).
 */
export function getDeviceId(): string {
  // The server only renders the document shell and never syncs. Workers also
  // refuse random values while modules load, so no id is made there.
  if (typeof window === 'undefined') return 'server';
  try {
    return loadDeviceId(
      {
        getString: (key) => window.localStorage.getItem(key) ?? undefined,
        set: (key, value) => window.localStorage.setItem(key, value),
      },
      ulid
    );
  } catch {
    return ulid();
  }
}
