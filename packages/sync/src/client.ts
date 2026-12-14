// The composition root: one SyncClient per app, holding the injected
// dependencies and the shared, ref-counted per-match instances.

import { getPreset } from '@sb/engine';
import {
  type DynamicBindingStore,
  createDynamicBinding,
} from './dynamic-binding';
import {
  type EventLog,
  SYNC_RETRY_INTERVAL_MS,
  createEventLog,
} from './event-log';
import {
  claimAnonymousMatches,
  deleteMatch,
  listScoredMatchIds,
  markCreated,
} from './local-matches';
import { resolveWriteAccess } from './match-row/access';
import { matchConfig } from './match-row/derive';
import {
  type MatchRowSnapshot,
  type MatchRowStore,
  createMatchRowStore,
} from './match-row/store';
import {
  type CreateOutcome,
  type QueuedMatchProblem,
  createMatchCreator,
  rowFromInsert,
} from './pending-create';
import { type Registry, createRegistry } from './registry';
import type {
  MatchRowInsert,
  MatchRowRecord,
  MatchRowUpdate,
  SyncSupabaseClient,
} from './remote/client';
import { byId } from './remote/events';
import { loadReplayEvents } from './replay';
import {
  PENDING_UPDATE_PREFIX,
  idsWithPrefix,
  storageKeys,
} from './storage/keys';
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
  /** A match started offline has reached the server: lists read from the
   *  server can be read again. */
  onMatchSent?: (matchId: string) => void;
  /** A match started offline can't be sent as things stand (its account
   *  isn't signed in here, or the server refused it). It stays on this
   *  device with its points. Once per match and reason. */
  onMatchStuck?: (matchId: string, problem: QueuedMatchProblem) => void;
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
  /** A finished match entered after it was played (a club's Add result):
   *  its row, its whole log and when it was played. Without a connection it
   *  waits on this device like a match started offline; with one, all of it
   *  is on the server when this resolves 'created'. */
  addFinishedMatch(
    row: MatchRowInsert,
    events: MatchEvent[],
    playedAt: string
  ): Promise<CreateOutcome>;
  /** Send every row queued by an offline start, the points scored on them,
   *  and the edits saved without a connection. Runs on its own when the
   *  device comes back online and when the account signed in changes; call
   *  it once when the app starts. */
  flushQueuedMatches(): Promise<void>;
  /** The matches started offline that still wait on this device, as rows
   *  with their edits, latest first (`updated_at`: when each was last
   *  scored here). */
  listQueuedMatches(): Promise<MatchRowRecord[]>;
  /** A match's events as this device holds them, in replay order: all there
   *  is of a match the server doesn't have yet. */
  readLocalEvents(matchId: string): Promise<MatchEvent[]>;
  /** The `matches` row this device holds for a match (queued, or last
   *  seen), if any. */
  readLocalRow(matchId: string): Promise<MatchRowRecord | null>;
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

/** How long a background send waits for a match's row and role. */
const ROW_WAIT_MS = 30_000;

/** The row once it is loaded and this device's role in it is known; null
 *  when it can't be read (or isn't in time). */
const whenRoleKnown = (
  store: MatchRowStore
): Promise<MatchRowSnapshot | null> =>
  new Promise((resolve) => {
    let unsubscribe = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (snapshot: MatchRowSnapshot | null) => {
      clearTimeout(timer);
      unsubscribe();
      resolve(snapshot);
    };
    const check = () => {
      const snapshot = store.getSnapshot();
      if (!snapshot.loaded) return;
      if (snapshot.status !== 'ready') done(null);
      else if (snapshot.isRoleKnown) done(snapshot);
    };
    unsubscribe = store.subscribe(check);
    timer = setTimeout(() => done(null), ROW_WAIT_MS);
    check();
  });

export const createSyncClient = (options: SyncClientOptions): SyncClient => {
  const {
    supabase,
    store,
    deviceId,
    channelFactory,
    connectivity,
    lingerMs = 1000,
    onMatchSent,
    onMatchStuck,
  } = options;
  const syncStatus = createSyncStatus();
  const online = connectivity ?? alwaysOnline;
  let isDisposed = false;
  const creator = createMatchCreator({
    supabase,
    store,
    connectivity: online,
    onStuck: onMatchStuck,
    // The server has the row now: the court's store learns the server's
    // row, and the points scored meanwhile go up. With no court open they
    // go up all the same.
    onCreated: (matchId) => {
      onMatchSent?.(matchId);
      void matchRows.peek(matchId)?.refresh();
      const log = eventLogs.peek(matchId);
      if (log) void log.reconcile();
      else void sendInBackground(matchId);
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
        amendQueued: (patch) => creator.amend(matchId, patch),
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

  // A match started offline whose court isn't open when its row goes up
  // (the app was closed after the game, and opens online on another page):
  // its points follow the row, and its end follows them. Otherwise the
  // server would show an empty live match until the court is opened here
  // again. Edits saved without a connection go up the same way. Resolves
  // false while something still waits.
  const sendWaitingEvents = async (matchId: string): Promise<boolean> => {
    if (isDisposed) return true;
    const row = matchRows.acquire(matchId);
    try {
      const snapshot = await whenRoleKnown(row.instance);
      if (isDisposed) return false;
      // Not on the server and not waiting here (deleted, or out of this
      // account's reach): nothing is left to send, so it isn't tried again.
      // A failed read or no answer in time is tried again.
      if (!snapshot) return row.instance.getSnapshot().status === 'missing';
      const access = resolveWriteAccess(snapshot);
      const isEdited = await row.instance.flushEdits();
      // Before the log starts: its first pass pushes with this key.
      eventLogs.get(matchId).setWriteToken(access.writeToken);
      const log = eventLogs.acquire(matchId);
      try {
        await log.instance.whenLoaded();
        await log.instance.reconcile();
        const { events, pendingCount } = log.instance.getSnapshot();
        if (pendingCount > 0) return false;
        const { format, meta, isEnded } = row.instance.getSnapshot();
        if (isEnded || !access.canEditMatch) return isEdited;
        const state = getPreset(format.preset).reducer(
          [...events],
          matchConfig(format, meta.isDoubles)
        );
        if (state.matchOver) await row.instance.setEnded(true);
        return isEdited;
      } finally {
        log.release();
      }
    } finally {
      row.release();
    }
  };

  // One match at a time. One that couldn't finish goes again after a pause
  // and when the device is next back online, as does a queued row: with no
  // court open, nothing else sends either of them again.
  let background: Promise<void> = Promise.resolve();
  const unsent = new Set<string>();
  let retry: ReturnType<typeof setTimeout> | null = null;
  const retryLater = () => {
    if (retry || isDisposed || !online.isOnline()) return;
    retry = setTimeout(() => {
      retry = null;
      void sendQueued();
    }, SYNC_RETRY_INTERVAL_MS);
  };
  // One send per match at a time: a second caller shares its answer.
  const sending = new Map<string, Promise<boolean>>();
  const sendNow = (matchId: string): Promise<boolean> => {
    const running = sending.get(matchId);
    if (running) return running;
    const next = sendWaitingEvents(matchId)
      .catch((error: unknown) => {
        console.warn('[sync] sending a queued match failed', error);
        return false;
      })
      .then((isDone) => {
        if (isDone) unsent.delete(matchId);
        else {
          unsent.add(matchId);
          retryLater();
        }
        return isDone;
      });
    sending.set(matchId, next);
    void next.finally(() => sending.delete(matchId));
    return next;
  };
  const sendInBackground = (matchId: string): Promise<void> => {
    background = background.then(async () => {
      await sendNow(matchId);
    });
    return background;
  };

  /** The queued rows, then what couldn't follow them earlier. */
  const sendQueued = async () => {
    const isWaiting = await creator.flushAll();
    // (Each send takes itself off the list later, never while it's read.)
    for (const matchId of unsent) void sendInBackground(matchId);
    if (isWaiting) retryLater();
  };

  // Edits saved while the server couldn't be reached, on matches whose court
  // isn't open here (an open one sends its own).
  const sendSavedEdits = async () => {
    try {
      const ids = idsWithPrefix(await store.keys(), PENDING_UPDATE_PREFIX);
      for (const id of ids) if (!matchRows.peek(id)) void sendInBackground(id);
    } catch (error: unknown) {
      console.warn('[sync] listing saved edits failed', error);
    }
  };

  const unsubscribeOnline = online.subscribe((isOnline) => {
    if (!isOnline) return;
    void sendQueued();
    void sendSavedEdits();
  });

  /** Create a row that may wait here; one that does is sent again later. */
  const createQueued = async (row: MatchRowInsert) => {
    watchAccount();
    const outcome = await creator.create(row, { canQueue: true });
    if (outcome === 'queued') retryLater();
    return outcome;
  };

  // A queued row waits for the account that started it. Listened for from
  // the first send, not on creation: the server builds this client too, and
  // it has no session.
  let unsubscribeAuth: (() => void) | null = null;
  let lastUid: string | null | undefined;
  const watchAccount = () => {
    if (unsubscribeAuth || isDisposed) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const uid = session?.user?.id ?? null;
      const isChange = uid !== lastUid;
      lastUid = uid;
      // The stored session at start (the app's own first send covers it),
      // the same account again, or nobody: nothing new to send as.
      if (event === 'INITIAL_SESSION' || !isChange || !uid) return;
      // After the listeners: Supabase holds its auth lock while they run,
      // and create_match waits for that lock to read the session.
      setTimeout(() => {
        if (!isDisposed) void creator.retryAll();
      }, 0);
    });
    unsubscribeAuth = () => data.subscription.unsubscribe();
  };

  return {
    supabase,
    store,
    deviceId,
    connectivity: online,
    syncStatus,
    eventLogs,
    matchRows,
    dynamicBindings,
    createMatch: (row, createOptions) => {
      if (createOptions?.canQueue) return createQueued(row);
      watchAccount();
      return creator.create(row, createOptions);
    },
    flushQueuedMatches: async () => {
      watchAccount();
      await sendQueued();
      await sendSavedEdits();
    },
    addFinishedMatch: async (row, events, playedAt) => {
      // Before the row: whatever sends it finds the log and the times. (A
      // row the server refuses takes them with it.)
      await store.set(storageKeys.events(row.id), events);
      await store.set(storageKeys.pendingUpdate(row.id), {
        started_at: playedAt,
        ended_at: playedAt,
      });
      const outcome = await createQueued(row);
      if (outcome === 'queued') return outcome;
      // Sent now, not behind other matches' sends (each can wait for its
      // row). What didn't land waits here and is sent again later.
      return (await sendNow(row.id)) ? 'created' : 'queued';
    },
    listQueuedMatches: async () =>
      Promise.all(
        (await creator.list()).map(async ({ row, at }) => ({
          ...rowFromInsert(row, at),
          updated_at: new Date(at).toISOString(),
          ...(await store.get<MatchRowUpdate>(
            storageKeys.pendingUpdate(row.id)
          )),
        }))
      ),
    readLocalEvents: async (matchId) =>
      [
        ...((await store.get<MatchEvent[]>(storageKeys.events(matchId))) ?? []),
      ].sort(byId),
    readLocalRow: async (matchId) =>
      (await store.get<MatchRowRecord>(storageKeys.matchRow(matchId))) ?? null,
    markCreated: (matchId) => markCreated(store, matchId),
    listScoredMatchIds: () => listScoredMatchIds(store),
    claimAnonymousMatches: () => claimAnonymousMatches(supabase, store),
    // A match still queued is dropped by the queue, which also takes it off
    // the server if a call for it lands after all.
    deleteMatch: async (matchId) => {
      if (!matchId) throw new Error('matchId required');
      if (await creator.discard(matchId)) return;
      await deleteMatch(supabase, store, matchId);
    },
    loadReplayEvents: (matchId) => loadReplayEvents(supabase, store, matchId),
    dispose() {
      isDisposed = true;
      if (retry) clearTimeout(retry);
      unsubscribeOnline();
      unsubscribeAuth?.();
      eventLogs.clear();
      matchRows.clear();
      dynamicBindings.clear();
    },
  };
};
