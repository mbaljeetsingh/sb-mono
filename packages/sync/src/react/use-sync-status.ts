import { useSyncExternalStore } from 'react';
import type { SyncStatusSnapshot } from '../sync-status';
import { useSyncClient } from './provider';

/** Unconfirmed events across every open match — drives the header sync pill. */
export function useSyncStatus(): SyncStatusSnapshot {
  const { syncStatus } = useSyncClient();
  return useSyncExternalStore(
    syncStatus.subscribe,
    syncStatus.getSnapshot,
    syncStatus.getSnapshot
  );
}
