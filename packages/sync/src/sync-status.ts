import { createObservable } from './internal/observable';
import type { ReadableStore } from './types';

// Global count of events written on this device but not yet confirmed in
// Supabase, summed over every open match. Each event log reports its own
// `pendingCount` here; the header pill reads the total. Memory only — pending
// is derived (local ids − remote ids), so a reload recomputes it.

export type SyncStatusSnapshot = {
  /** Unconfirmed events across all open matches. */
  total: number;
  hasPending: boolean;
  byMatch: ReadonlyMap<string, number>;
};

export interface SyncStatusStore extends ReadableStore<SyncStatusSnapshot> {
  setPending(matchId: string, count: number): void;
}

const EMPTY: SyncStatusSnapshot = {
  total: 0,
  hasPending: false,
  byMatch: new Map(),
};

export const createSyncStatus = (): SyncStatusStore => {
  const state = createObservable(EMPTY);
  return {
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    setPending(matchId, count) {
      const current = state.getSnapshot().byMatch;
      const n = Math.max(0, count);
      if ((current.get(matchId) ?? 0) === n) return;
      const byMatch = new Map(current);
      if (n === 0) byMatch.delete(matchId);
      else byMatch.set(matchId, n);
      let total = 0;
      for (const v of byMatch.values()) total += v;
      state.set({ total, hasPending: total > 0, byMatch });
    },
  };
};
