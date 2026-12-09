import { clearLocalMatch, type KeyValueStore } from '@sb/sync';
import { matchPrefKeys, OPERATOR_PREFIXES } from './pref-keys';
import type { PrefStore } from './prefs';

/** After a match is deleted: its per-match preferences on this device. */
export function forgetMatchPrefs(prefs: PrefStore, matchId: string): void {
  for (const key of matchPrefKeys(matchId)) {
    try {
      prefs.remove(key);
    } catch {
      // Storage blocked: nothing to clear.
    }
  }
}

/**
 * After account deletion: the deleted matches' local copies and the
 * operator's own preferences (saved names, last format, per-match screen
 * state). Other matches' logs stay, since anonymous ones scored here may
 * still hold unsynced points.
 */
export async function clearDeviceData(
  prefs: PrefStore,
  store: KeyValueStore,
  matchIds: readonly string[]
): Promise<void> {
  await Promise.all(
    matchIds.map((id) => clearLocalMatch(store, id).catch(() => undefined))
  );
  let keys: string[] = [];
  try {
    keys = prefs.getAllKeys();
  } catch {
    return; // Storage blocked: nothing to clear.
  }
  for (const key of keys) {
    if (OPERATOR_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      try {
        prefs.remove(key);
      } catch {
        // Keep going: the rest can still be cleared.
      }
    }
  }
}
