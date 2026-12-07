import { type KeyValueStore, clearLocalMatch } from '@sb/sync';
import { writeStorage } from '@/hooks/use-local-storage';
import type { StorageKey } from '@/lib/stored-value';

// This operator's data on the device. sb:theme, sb:device-id and
// sb:court-color are device settings and stay.
const PREFIXES = [
  'sb:recent-players', // and sb:recent-players-hint
  'sb:last-format',
  'sb:control-layout:',
  'sb:render-anchors:',
];

const isOperatorKey = (key: string): key is StorageKey =>
  PREFIXES.some((prefix) => key.startsWith(prefix));

/**
 * After account deletion: the deleted matches' local copies and the saved
 * player names. Other matches' logs stay, since anonymous ones scored here
 * may still hold unsynced points.
 */
export async function clearDeviceData(
  store: KeyValueStore,
  matchIds: readonly string[]
) {
  await Promise.all(
    matchIds.map((id) => clearLocalMatch(store, id).catch(() => undefined))
  );
  let keys: string[] = [];
  try {
    keys = Object.keys(window.localStorage);
  } catch {
    return; // Storage blocked: nothing to clear.
  }
  for (const key of keys.filter(isOperatorKey)) writeStorage(key, undefined);
}
