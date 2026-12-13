// The composition root: one SyncClient per app, holding the injected
// dependencies and the shared, ref-counted per-match instances.

import {
  type DynamicBindingStore,
  createDynamicBinding,
} from './dynamic-binding';
import { type EventLog, createEventLog } from './event-log';
import {
  claimAnonymousMatches,
  deleteMatch,
  listScoredMatchIds,
  markCreated,
} from './local-matches';
import { type MatchRowStore, createMatchRowStore } from './match-row/store';
import { type CreateOutcome, createMatchCreator } from './pending-create';
import { type Registry, createRegistry } from './registry';
import type { MatchRowInsert, SyncSupabaseClient } from './remote/client';
import { loadReplayEvents } from './replay';
import { type SyncStatusStore, createSyncStatus } from './sync-status';
import type {
  Connectivity,
  CrossTabChannelFactory,
  KeyValueStore,
  MatchEvent,
} from './types';

export type SyncClientOptions = {
  supabase: SyncSupabaseClient;
  /** Event log + tombstones + scored flags. `createIdbStore()` on the web. */
  store: KeyValueStore;
  /** Stable per-install id, stamped on every event and used for the active-scorer lock. */
  deviceId: string;
  /** Same-device cross-tab mirroring; omit where there are no tabs (native). */
  channelFactory?: CrossTabChannelFactory;
  connectivity?: Connectivity;
  /** How long an unused per-match instance survives before disposal (default 1 s). */
  lingerMs?: number;
};

export interface SyncClient {
  readonly supabase: SyncSupabaseClient;
  readonly store: KeyValueStore;
  readonly deviceId: string;
  /** Online state, from the app's seam (always online when none was given). */
  readonly connectivity: Connectivity;
  readonly syncStatus: SyncStatusStore;
  readonly eventLogs: Registry<EventLog>;
  readonly matchRows: Registry<MatchRowStore>;
  readonly dynamicBindings: Registry<DynamicBindingStore>;
  /** Create a match (the only way a row is made); keeps its owner key here.
   *  With `canQueue` (setup), a create the server can't be reached for waits
   *  on this device and resolves 'queued': the court opens, and the row is
   *  sent before any of its events once the device is back online. */
  createMatch(
    row: MatchRowInsert,
    options?: { canQueue?: boolean }
  ): Promise<CreateOutcome>;
  /** Send every row queued by an offline start. Runs on its own when the
   *  device comes back online; call it once when the app starts. */
  flushQueuedMatches(): Promise<void>;
  markCreated(matchId: string): Promise<void>;
  listScoredMatchIds(): Promise<string[]>;
  /** After sign-in: the anonymous matches this device holds owner keys for. */
  claimAnonymousMatches(): Promise<number>;
  deleteMatch(matchId: string): Promise<void>;
  loadReplayEvents(matchId: string): Promise<MatchEvent[]>;
  /** Dispose every instance (tests, sign-out-and-reset, HMR). */
  dispose(): void;
}

const alwaysOnline: Connectivity = {
  isOnline: () => true,
  subscribe: () => () => undefined,
};

export const createSyncClient = (options: SyncClientOptions): SyncClient => {
  const {
    supabase,
    store,
    deviceId,
    channelFactory,
    connectivity,
    lingerMs = 1000,
  } = options;
  const syncStatus = createSyncStatus();
  const online = connectivity ?? alwaysOnline;
  const creator = createMatchCreator({
    supabase,
    store,
    connectivity: online,
    // The server has the row now: the court's store learns its owner key
    // and the server's row, and the points scored meanwhile go up.
    onCreated: (matchId) => {
      void matchRows.peek(matchId)?.refresh();
      void eventLogs.peek(matchId)?.reconcile();
    },
  });

  const eventLogs = createRegistry(
    (matchId) =>
      createEventLog({
        matchId,
        supabase,
        store,
        deviceId,
        channelFactory,
        connectivity,
        syncStatus,
        // Nothing goes up before the match's row: the server would refuse it.
        whenRowSent: () => creator.flush(matchId),
        // A refused write: ask the server again what this device may do
        // (an answer of none drops the refused points, below).
        onRefused: () => {
          void matchRows.peek(matchId)?.recheckRole();
        },
      }),
    { lingerMs }
  );
  const matchRows = createRegistry(
    (matchId) =>
      createMatchRowStore({
        matchId,
        supabase,
        store,
        deviceId,
        connectivity,
        // The server says this device may not write here (whenever it is
        // asked): points it refused can never land, so stop showing them.
        // A failed check, or nothing to ask, keeps them.
        onNoRole: () => eventLogs.peek(matchId)?.dropRefused(),
      }),
    {
      lingerMs,
    }
  );
  const dynamicBindings = createRegistry(
    (dynamicId) => createDynamicBinding({ dynamicId, supabase }),
    {
      lingerMs,
    }
  );

  const unsubscribeOnline = online.subscribe((isOnline) => {
    if (isOnline) void creator.flushAll();
  });

  return {
    supabase,
    store,
    deviceId,
    connectivity: online,
    syncStatus,
    eventLogs,
    matchRows,
    dynamicBindings,
    createMatch: (row, options) => creator.create(row, options),
    flushQueuedMatches: () => creator.flushAll(),
    markCreated: (matchId) => markCreated(store, matchId),
    listScoredMatchIds: () => listScoredMatchIds(store),
    claimAnonymousMatches: () => claimAnonymousMatches(supabase, store),
    deleteMatch: (matchId) => deleteMatch(supabase, store, matchId),
    loadReplayEvents: (matchId) => loadReplayEvents(supabase, store, matchId),
    dispose() {
      unsubscribeOnline();
      eventLogs.clear();
      matchRows.clear();
      dynamicBindings.clear();
    },
  };
};
