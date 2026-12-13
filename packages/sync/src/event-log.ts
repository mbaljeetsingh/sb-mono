// Event log for one match — local-first, synced to Supabase.
//
//  1. The KeyValueStore (IndexedDB on the web) holds the log, so points
//     survive tab crashes and venue WiFi. Read once on start.
//  2. Supabase `events` is the cross-device source of truth. Reconcile diffs
//     ids: pushes local-only events, merges remote-only ones. It runs on start,
//     whenever the realtime channel (re)joins, when connectivity returns, when
//     the write token changes, and every 10 s while anything is unconfirmed.
//  3. A cross-tab channel (BroadcastChannel) mirrors writes to sibling tabs on
//     the same device, faster than a realtime round trip.
//  4. append() writes memory → store → sibling tabs → fire-and-forget push.
//     replace() (undo, restart) drops events locally and deletes them remotely.
//     Deleted ids are tombstoned and persisted: no reconcile, realtime echo or
//     stale device can resurrect an undone point, and the remote delete is
//     re-issued until a fetch confirms it.
//  5. pendingCount = local events not yet seen remotely; the diff is the
//     queue. The ids seen remotely are persisted (`sb:confirmed:{id}`) so a
//     device that missed an undo (closed, offline, dropped socket) can tell a
//     point deleted elsewhere — confirmed before, missing now — from one it
//     never pushed, and drops the first instead of pushing it back.
//
// Match rows are created only by /new. If the row is missing, pushes fail
// with an FK violation (terminal) instead of backfilling a stub row. A row
// /new queued offline is sent first (`whenRowSent`); until then the events
// wait here as pending.

import { monotonicFactory } from 'ulid';
import { createObservable } from './internal/observable';
import type { SyncSupabaseClient } from './remote/client';
import {
  byId,
  deleteEvents,
  eventFromRow,
  fetchEvents,
  fetchExistingIds,
  type PushResult,
  pushEvent,
} from './remote/events';
import { storageKeys } from './storage/keys';
import type { SyncStatusStore } from './sync-status';
import type {
  Connectivity,
  CrossTabChannel,
  CrossTabChannelFactory,
  KeyValueStore,
  MatchEvent,
  NewMatchEvent,
  ReadableStore,
} from './types';

/**
 * Local guard against fat-finger double taps: a `point` for the same side
 * within this window is dropped. Not a cross-device dedup (the active-scorer
 * lock is); compared as an absolute difference because events from another
 * device may carry timestamps ahead of this clock.
 */
export const POINT_DEDUP_WINDOW_MS = 250;
/** Retry cadence while events or deletes are unconfirmed. */
export const SYNC_RETRY_INTERVAL_MS = 10_000;
/** Retry ticks between full passes when nothing is pending: a broadcast or
 *  insert lost while the socket stayed up is caught within a minute. */
const IDLE_RECONCILE_TICKS = 6;
/** Realtime broadcast announcing deleted event ids to other devices. */
const DELETED_EVENT = 'events-deleted';

export type EventLogSnapshot = {
  /** Sorted by id (ULID), which is replay order. */
  events: readonly MatchEvent[];
  /**
   * True once the store and Supabase have both contributed — after the first
   * reconcile, whether or not the network answered. Decisions like "is this
   * match fresh, should I write match.start?" must wait for it, or a scorer
   * opening a fresh browser stamps a phantom match.start before the real
   * events arrive.
   */
  loaded: boolean;
  /** Events written here that Supabase hasn't confirmed. 0 until loaded. */
  pendingCount: number;
};

export interface EventLog extends ReadableStore<EventLogSnapshot> {
  readonly matchId: string;
  /** Hydrate from the store, open channels, reconcile. Idempotent. */
  start(): void;
  /** Resolves once `loaded` is true (never, if disposed first). */
  whenLoaded(): Promise<void>;
  /** Stamp id + ts and add the event. Returns the stored event — or, for a
   *  duplicate point inside the dedup window, the one already kept. */
  append(event: NewMatchEvent): MatchEvent;
  /** Make the log equal `next`: removed ids are tombstoned and deleted
   *  remotely, new ones are pushed. Used by undo and restart. */
  replace(next: readonly MatchEvent[]): void;
  clear(): void;
  /**
   * Route writes through the token RPCs (`append_event_with_token`,
   * `delete_events_with_token`). Only for co-scorers on a match they don't
   * own; owners and anonymous-match writers keep `null` (RLS path).
   */
  setWriteToken(token: string | null): void;
  /** Forget the events the server refused for lack of permission and never
   *  took: for when it has since said this device may not write here (a
   *  removed club admin, a reset scorer key), so they can never land. */
  dropRefused(): void;
  /** Diff with Supabase now. Concurrent calls coalesce into one extra pass. */
  reconcile(): Promise<void>;
  /** Stop all I/O. Persisted data stays; a new log for the id picks it up. */
  dispose(): void;
}

export type EventLogOptions = {
  matchId: string;
  supabase: SyncSupabaseClient;
  store: KeyValueStore;
  deviceId: string;
  channelFactory?: CrossTabChannelFactory;
  connectivity?: Connectivity;
  syncStatus?: SyncStatusStore;
  writeToken?: string | null;
  /** The server refused a push for lack of permission (once per event): the
   *  caller may ask again what this device may do, and `dropRefused()` if
   *  the answer is nothing. */
  onRefused?: () => void;
  /** Resolves true once the server has the match's row: sends the row first
   *  when it waits on this device (started offline), false while it can't.
   *  Asked before pushing until it says true. */
  whenRowSent?: () => Promise<boolean>;
  /** Clock, for tests. */
  now?: () => number;
  /** Event id generator; defaults to a monotonic ULID so same-ms appends keep order. */
  newId?: () => string;
  retryIntervalMs?: number;
};

type CrossTabMessage =
  | { type: 'append'; event: MatchEvent }
  | { type: 'replace'; events: MatchEvent[]; removed: string[] }
  // Ids a sibling has seen on the server: confirmed here too, so a tab never
  // pushes back a relayed event that was undone elsewhere.
  | { type: 'confirmed'; ids: string[] }
  // A sibling's push of the id is out (or done): don't push it meanwhile.
  | { type: 'pushing'; id: string; isDone: boolean };

const isCrossTabMessage = (m: unknown): m is CrossTabMessage => {
  if (typeof m !== 'object' || m === null) return false;
  const msg = m as Partial<Record<string, unknown>>;
  if (msg.type === 'append')
    return typeof msg.event === 'object' && msg.event !== null;
  if (msg.type === 'confirmed')
    return (
      Array.isArray(msg.ids) && msg.ids.every((id) => typeof id === 'string')
    );
  if (msg.type === 'pushing')
    return typeof msg.id === 'string' && typeof msg.isDone === 'boolean';
  return (
    msg.type === 'replace' &&
    Array.isArray(msg.events) &&
    Array.isArray(msg.removed)
  );
};

const INITIAL: EventLogSnapshot = {
  events: [],
  loaded: false,
  pendingCount: 0,
};

export const createEventLog = (options: EventLogOptions): EventLog => {
  const {
    matchId,
    supabase,
    store,
    deviceId,
    channelFactory,
    connectivity,
    syncStatus,
    now = Date.now,
    newId = monotonicFactory(),
    retryIntervalMs = SYNC_RETRY_INTERVAL_MS,
  } = options;
  let writeToken = options.writeToken ?? null;

  const state = createObservable(INITIAL);
  let events: MatchEvent[] = [];
  let loaded = false;
  // Ids confirmed in Supabase — by the last fetch, a successful push, or a
  // realtime INSERT (never anything else: an id here that the server lacks
  // reads as "deleted elsewhere"). Pending = events whose id isn't here.
  // Persisted for local events, so it survives a reload.
  let remoteIds = new Set<string>();
  // The confirmed ids last written to the store, joined.
  let savedConfirmed = '';
  // Whether any fetch has answered since start.
  let hasFetched = false;
  // Ids deleted on this device. Persisted; never merged back.
  let tombstones = new Set<string>();
  // Tombstoned ids whose remote delete no fetch has confirmed yet.
  const pendingDeletes = new Set<string>();
  // Confirmed ids missing from a fetch that the per-id check couldn't reach:
  // kept (never re-pushed) and checked again on the next pass.
  const unverified = new Set<string>();

  let started = false;
  let hydrated = false;
  let disposed = false;
  let crossTab: CrossTabChannel | null = null;
  let unsubscribeCrossTab: (() => void) | null = null;
  let realtime: ReturnType<SyncSupabaseClient['channel']> | null = null;
  let retryTimer: ReturnType<typeof setInterval> | null = null;
  let unsubscribeConnectivity: (() => void) | null = null;
  let reconciling: Promise<void> | null = null;
  let reconcileAgain = false;
  let markLoaded: () => void = () => {};
  const loadedPromise = new Promise<void>((resolve) => {
    markLoaded = resolve;
  });

  // ─── State + persistence ────────────────────────────────────────────────

  const countPending = () => {
    if (!loaded) return 0;
    let n = 0;
    for (const e of events) if (!remoteIds.has(e.id)) n++;
    return n;
  };

  const emit = () => {
    const pendingCount = countPending();
    const prev = state.getSnapshot();
    if (
      prev.events !== events ||
      prev.loaded !== loaded ||
      prev.pendingCount !== pendingCount
    ) {
      state.set({ events, loaded, pendingCount });
    }
    if (!disposed) syncStatus?.setPending(matchId, pendingCount);
    persistConfirmed();
  };

  // Writes are chained so they land in the order they were issued, whatever
  // the store does internally.
  let writes: Promise<void> = Promise.resolve();
  const enqueueWrite = (key: string, value: unknown) => {
    writes = writes
      .then(() => store.set(key, value))
      .catch((error: unknown) =>
        console.warn('[sync] local write failed', key, error)
      );
  };
  const persistEvents = () => enqueueWrite(storageKeys.events(matchId), events);
  // Posted now, and again once the writes queued so far have landed: a tab
  // opening in between (listening, but its store read already done) still
  // gets it. Applying a message twice changes nothing.
  const post = (message: CrossTabMessage) => {
    const channel = crossTab;
    if (!channel || disposed) return;
    channel.postMessage(message);
    void writes.then(() => channel.postMessage(message));
  };
  const persistTombstones = () =>
    enqueueWrite(storageKeys.tombstones(matchId), [...tombstones]);

  // Not before hydration: the set doesn't hold the stored ids yet.
  const persistConfirmed = () => {
    if (!hydrated || disposed) return;
    const confirmed = events
      .filter((e) => remoteIds.has(e.id))
      .map((e) => e.id);
    const joined = confirmed.join();
    if (joined === savedConfirmed) return;
    savedConfirmed = joined;
    enqueueWrite(storageKeys.confirmed(matchId), confirmed);
    post({ type: 'confirmed', ids: confirmed });
  };

  const setEvents = (next: MatchEvent[]) => {
    events = next;
    persistEvents();
  };

  const addTombstones = (ids: readonly string[]) => {
    const fresh = ids.filter((id) => !tombstones.has(id));
    if (!fresh.length) return;
    tombstones = new Set([...tombstones, ...fresh]);
    persistTombstones();
  };

  /** Adds events not already present or tombstoned. Returns whether any were. */
  const mergeIn = (incoming: readonly MatchEvent[]): boolean => {
    const have = new Set(events.map((e) => e.id));
    const fresh = incoming.filter(
      (e) => !have.has(e.id) && !tombstones.has(e.id)
    );
    if (!fresh.length) return false;
    setEvents([...events, ...fresh].sort(byId));
    return true;
  };

  const removeIds = (ids: ReadonlySet<string>) => {
    if (!events.some((e) => ids.has(e.id))) return;
    setEvents(events.filter((e) => !ids.has(e.id)));
  };

  const markRemote = (id: string) => {
    if (remoteIds.has(id)) return;
    remoteIds = new Set(remoteIds).add(id);
    emit();
  };

  // ─── Remote ─────────────────────────────────────────────────────────────

  // Ids with a push awaiting its answer.
  const pushing = new Set<string>();
  // Ids the server refused for lack of permission (each reported once).
  const refused = new Set<string>();

  const dropRefused = () => {
    if (disposed) return;
    const gone = new Set([...refused].filter((id) => !remoteIds.has(id)));
    refused.clear();
    if (!gone.size) return;
    // Not tombstoned: nothing to delete on the server, and this device may
    // not delete there either.
    removeIds(gone);
    emit();
  };
  // id -> when a sibling said its push went out. Trusted for a few retry
  // ticks only: a tab that dies without disposing never says it's done.
  const siblingPushing = new Map<string, number>();
  let isRowSent = !options.whenRowSent;
  const push = async (event: MatchEvent): Promise<PushResult> => {
    // Pushed before the row, a point is refused, and a refusal can let it go.
    if (!isRowSent) {
      if (!(await options.whenRowSent?.())) return 'retryable';
      isRowSent = true;
      if (disposed) return 'retryable';
    }
    const { id } = event;
    pushing.add(id);
    if (!disposed)
      crossTab?.postMessage({ type: 'pushing', id, isDone: false });
    try {
      const result = await pushEvent(supabase, {
        matchId,
        deviceId,
        writeToken,
        event,
      });
      if (result === 'ok' && !disposed) markRemote(id);
      if (result === 'refused' && !disposed && !refused.has(id)) {
        refused.add(id);
        options.onRefused?.();
      }
      return result;
    } finally {
      pushing.delete(id);
      if (!disposed)
        crossTab?.postMessage({ type: 'pushing', id, isDone: true });
    }
  };

  const issueDelete = (ids: string[]) => {
    for (const id of ids) pendingDeletes.add(id);
    void deleteEvents(supabase, { matchId, writeToken, ids }).then(
      (deleted) => {
        if (deleted?.length && !disposed) announceDeleted(deleted);
      }
    );
  };

  const reconcileOnce = async () => {
    // Snapshot before fetching: an event confirmed by then is in the fetch
    // unless someone deleted it. Taken after, a push landing mid-fetch would
    // look deleted.
    const confirmedBefore = new Set(remoteIds);
    const remote = await fetchEvents(supabase, matchId);
    if (disposed) return;
    if (!remote) return; // offline / failing: the retry tick tries again.
    hasFetched = true;
    const remoteSet = new Set(remote.map((e) => e.id));
    for (const id of unverified) if (remoteSet.has(id)) unverified.delete(id);

    // Deletes confirmed gone leave the retry set; anything tombstoned but still
    // present remotely (failed delete, or a stale device pushed it back) gets
    // the delete re-issued.
    for (const id of pendingDeletes)
      if (!remoteSet.has(id)) pendingDeletes.delete(id);
    const undeleted = remote
      .filter((e) => tombstones.has(e.id))
      .map((e) => e.id);
    if (undeleted.length) issueDelete(undeleted);

    // Confirmed before, missing now: undone on another device while this one
    // missed the announcement. Pushing it back would resurrect the point.
    // Checked per id (the fetch is capped by PostgREST's max_rows); whatever
    // survives is still there or couldn't be checked — confirmed either way,
    // never re-pushed, and rechecked until a check gets through.
    const vanished = events
      .filter((e) => confirmedBefore.has(e.id) && !remoteSet.has(e.id))
      .map((e) => e.id);
    if (vanished.length) {
      const isChecked = await dropDeleted(vanished);
      if (disposed) return;
      for (const id of vanished) {
        const isKept = events.some((e) => e.id === id);
        if (isKept) remoteSet.add(id);
        if (isKept && !isChecked) unverified.add(id);
        else unverified.delete(id);
      }
    }

    // Pull — never tombstoned ids, or an undo resurrects on the next pass.
    mergeIn(remote);
    // Ids confirmed while the fetch was out (a realtime INSERT, a push's
    // answer, a sibling tab) can be missing from an answer that predates
    // them. Keep them: dropped, they'd read as unpushed and be pushed back
    // even if undone meanwhile. One deleted since is caught next pass.
    for (const id of remoteIds) if (!confirmedBefore.has(id)) remoteSet.add(id);
    remoteIds = remoteSet;
    emit();

    // Push sequentially, so a dead network doesn't fan out a request per event.
    for (const event of events.filter((e) => !remoteSet.has(e.id))) {
      if (disposed) return;
      // Undone while an earlier push was in flight: pushing it would resurrect it.
      if (tombstones.has(event.id) || !events.includes(event)) continue;
      // A push still out may have landed (its answer confirms it), and one
      // confirmed since the fetch is there or was deleted since: either way,
      // pushing again could bring back a point undone meanwhile.
      const { id } = event;
      const siblingSince = siblingPushing.get(id);
      const isSiblingPushing =
        siblingSince !== undefined &&
        now() - siblingSince < 3 * retryIntervalMs;
      if (pushing.has(id) || isSiblingPushing || remoteIds.has(id)) continue;
      const result = await push(event);
      // Network down: back off until the next trigger. A terminal rejection
      // (RLS, FK) can never land and must not block the events behind it.
      if (result === 'retryable') break;
    }
  };

  const reconcile = (): Promise<void> => {
    if (disposed) return Promise.resolve();
    if (reconciling) {
      reconcileAgain = true;
      return reconciling;
    }
    reconciling = (async () => {
      try {
        do {
          reconcileAgain = false;
          await reconcileOnce();
        } while (reconcileAgain && !disposed);
      } catch (error: unknown) {
        console.warn('[sync] reconcile failed', error);
      } finally {
        reconciling = null;
      }
    })();
    return reconciling;
  };

  // ─── Incoming: realtime + sibling tabs ──────────────────────────────────

  const onRemoteInsert = (row: unknown) => {
    const event = eventFromRow(row as Parameters<typeof eventFromRow>[0]);
    // Something (a stale device, a push that raced the undo) wrote back an
    // event deleted here: delete it again now rather than at the next reconcile.
    if (tombstones.has(event.id)) {
      issueDelete([event.id]);
      return;
    }
    if (mergeIn([event])) emit();
    markRemote(event.id);
  };

  // Drops events deleted on another device. The ids are only a hint — anyone
  // who can open the match can broadcast on its topic — so each is checked on
  // the server first. Acting blindly would let a viewer of an owned match make
  // the owner's device delete real points (its reconcile re-deletes
  // tombstones). A local event is dropped only if it was confirmed before the
  // check: an unpushed one is pending, not deleted, even if its push lands
  // while the check is in flight.
  // Resolves false when the check couldn't reach the server.
  const dropDeleted = async (ids: readonly string[]): Promise<boolean> => {
    const candidates = [...new Set(ids)].filter((id) => !tombstones.has(id));
    if (!candidates.length) return true;
    const confirmedBefore = new Set(
      candidates.filter((id) => remoteIds.has(id))
    );
    const present = await fetchExistingIds(supabase, matchId, candidates);
    if (disposed || !present) return false;
    const gone: string[] = [];
    for (const id of candidates) {
      if (present.has(id)) continue; // not deleted (or a forged announcement)
      const isLocal = events.some((e) => e.id === id);
      if (isLocal ? confirmedBefore.has(id) && remoteIds.has(id) : reconciling)
        gone.push(id);
      // Not local and no fetch in flight: nothing could resurrect it.
    }
    if (!gone.length) return true;
    // Tombstoning ids that aren't here yet matters while a reconcile is in
    // flight: its fetch may predate the delete and would merge them back.
    addTombstones(gone);
    const goneSet = new Set(gone);
    removeIds(goneSet);
    if (gone.some((id) => remoteIds.has(id))) {
      remoteIds = new Set([...remoteIds].filter((id) => !goneSet.has(id)));
    }
    emit();
    return true;
  };

  const onCrossTab = (message: unknown) => {
    if (disposed || !isCrossTabMessage(message)) return;
    if (message.type === 'append') {
      if (mergeIn([message.event])) emit();
      return;
    }
    if (message.type === 'pushing') {
      if (message.isDone) siblingPushing.delete(message.id);
      else siblingPushing.set(message.id, now());
      return;
    }
    if (message.type === 'confirmed') {
      const fresh = message.ids.filter((id) => !remoteIds.has(id));
      if (!fresh.length) return;
      remoteIds = new Set([...remoteIds, ...fresh]);
      emit();
      return;
    }
    addTombstones(message.removed);
    removeIds(new Set(message.removed));
    mergeIn(message.events);
    emit();
  };

  // One channel per match, on a topic every device shares:
  //  - postgres_changes INSERT for events written anywhere;
  //  - a broadcast for deletions. A filtered postgres_changes DELETE is never
  //    delivered: without REPLICA IDENTITY FULL (a schema change) the old
  //    record carries only the id, so `match_id=eq.…` can't match. Unfiltered
  //    would push every delete in the database to every viewer. So the device
  //    that deletes announces the ids once the delete has landed, and
  //    receivers verify against the server before acting.
  const subscribeRealtime = async () => {
    const topic = `match-events:${matchId}`;
    // The registry keeps one live log per match, so a channel already on
    // this topic is a disposed predecessor still closing — reusing it would
    // fail ("cannot add callbacks after subscribe()").
    await Promise.all(
      supabase
        .getChannels()
        .filter((c) => c.topic === `realtime:${topic}`)
        .map((c) => supabase.removeChannel(c))
    );
    if (disposed) return;
    realtime = supabase
      .channel(topic, { config: { broadcast: { self: false } } })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'events',
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          if (!disposed) onRemoteInsert(payload.new);
        }
      )
      .on('broadcast', { event: DELETED_EVENT }, ({ payload }) => {
        const ids = (payload as { ids?: unknown } | undefined)?.ids;
        if (disposed || !Array.isArray(ids)) return;
        void dropDeleted(
          ids.filter((id): id is string => typeof id === 'string')
        );
      })
      // (Re)joining — first join or after a dropped socket — may have missed
      // changes; diff again. Before the first load this coalesces with it.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void reconcile();
      });
  };

  const announceDeleted = (ids: string[]) => {
    void realtime?.send({
      type: 'broadcast',
      event: DELETED_EVENT,
      payload: { ids },
    });
  };

  // ─── Lifecycle ──────────────────────────────────────────────────────────

  const hydrate = async () => {
    const [stored, storedTombstones, storedConfirmed] = await Promise.all([
      store.get<MatchEvent[]>(storageKeys.events(matchId)),
      store.get<string[]>(storageKeys.tombstones(matchId)),
      store.get<string[]>(storageKeys.confirmed(matchId)),
    ]).catch((error: unknown) => {
      console.warn('[sync] reading the local event log failed', error);
      return [undefined, undefined, undefined] as const;
    });
    if (disposed) return;
    // Union with anything appended (and confirmed) before hydration finished.
    if (storedTombstones?.length)
      tombstones = new Set([...tombstones, ...storedTombstones]);
    if (storedConfirmed?.length) {
      savedConfirmed = storedConfirmed.join();
      remoteIds = new Set([...storedConfirmed, ...remoteIds]);
    }
    const merged = new Map<string, MatchEvent>();
    for (const e of [...(stored ?? []), ...events]) {
      if (!tombstones.has(e.id)) merged.set(e.id, e);
    }
    events = [...merged.values()].sort(byId);
    if (events.length !== (stored?.length ?? 0)) persistEvents();
    hydrated = true;
    emit();
  };

  const start = () => {
    if (started || disposed) return;
    started = true;
    void (async () => {
      const finishLoading = () => {
        if (loaded) return;
        loaded = true;
        emit();
        markLoaded();
      };
      // Listen to sibling tabs before reading the store, holding messages
      // until hydrated: one posted in between would otherwise be lost (a
      // point or an undo this tab never sees, then overwrites in the store).
      const early: unknown[] = [];
      if (channelFactory) {
        crossTab = channelFactory(`sb-match-${matchId}`);
        unsubscribeCrossTab = crossTab.subscribe((message) => {
          if (hydrated) onCrossTab(message);
          else early.push(message);
        });
      }
      await hydrate();
      if (disposed) return;
      for (const message of early.splice(0)) onCrossTab(message);
      // Offline: the log on the device is all there is. Don't make a reload
      // wait out the fetch's retries; reconcile still runs when it's back.
      if (connectivity && !connectivity.isOnline()) finishLoading();
      await subscribeRealtime();
      if (disposed) return;
      await reconcile();
      if (disposed) return;
      finishLoading();
      let ticks = 0;
      retryTimer = setInterval(() => {
        ticks += 1;
        const hasPending =
          !hasFetched ||
          events.some((e) => !remoteIds.has(e.id)) ||
          pendingDeletes.size > 0 ||
          unverified.size > 0 ||
          remoteIds.size === 0;
        if (hasPending || ticks % IDLE_RECONCILE_TICKS === 0) void reconcile();
      }, retryIntervalMs);
      unsubscribeConnectivity =
        connectivity?.subscribe((isOnline) => {
          if (isOnline) void reconcile();
        }) ?? null;
    })();
  };

  // ─── Writes ─────────────────────────────────────────────────────────────

  const append = (input: NewMatchEvent): MatchEvent => {
    const event = { ...input, id: newId(), ts: now() } as MatchEvent;

    if (event.type === 'point') {
      const side = event.side;
      const recent = events.find(
        (e) =>
          e.type === 'point' &&
          e.side === side &&
          Math.abs(event.ts - e.ts) < POINT_DEDUP_WINDOW_MS
      );
      if (recent) {
        console.warn(
          '[sync] dropping duplicate point within',
          POINT_DEDUP_WINDOW_MS,
          'ms',
          {
            kept: recent.id,
            dropped: event.id,
          }
        );
        return recent;
      }
    }

    setEvents([...events, event].sort(byId));
    // "Scored on this device" — drives the anonymous /matches list and
    // claim-on-sign-in. Only the tap path sets it; realtime and sibling tabs
    // don't, so passive screens never list the match.
    enqueueWrite(storageKeys.scored(matchId), now());
    emit();
    post({ type: 'append', event });
    // Fire and forget — on failure the event stays pending for the retry tick.
    void push(event);
    return event;
  };

  const replace = (next: readonly MatchEvent[]) => {
    const before = new Set(events.map((e) => e.id));
    const nextIds = new Set(next.map((e) => e.id));
    const removed = events.filter((e) => !nextIds.has(e.id)).map((e) => e.id);
    const kept = next.filter((e) => !tombstones.has(e.id));
    const added = kept.filter((e) => !before.has(e.id));

    // Tombstone before broadcasting or deleting, so nothing can re-merge the
    // removed ids in between.
    addTombstones(removed);
    setEvents([...kept].sort(byId));
    if (removed.length) {
      remoteIds = new Set(remoteIds);
      for (const id of removed) remoteIds.delete(id);
    }
    emit();
    post({ type: 'replace', events: events.slice(), removed });
    // Propagate the undo so other devices (the OBS laptop) roll back too. On
    // failure the ids stay in pendingDeletes and reconcile retries.
    if (removed.length) issueDelete(removed);
    for (const event of added) void push(event);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    // Its pushes' answers will go unheard: siblings may push those again.
    for (const id of pushing)
      crossTab?.postMessage({ type: 'pushing', id, isDone: true });
    unsubscribeCrossTab?.();
    // After the posts still waiting on their writes.
    const channel = crossTab;
    void writes.then(() => channel?.close());
    if (realtime) void supabase.removeChannel(realtime);
    if (retryTimer) clearInterval(retryTimer);
    unsubscribeConnectivity?.();
    // The events are still in the store; the next log for this match
    // recomputes pending. Clear this one's contribution so it can't linger.
    syncStatus?.setPending(matchId, 0);
  };

  return {
    matchId,
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    start,
    whenLoaded: () => loadedPromise,
    append,
    replace,
    clear: () => replace([]),
    setWriteToken(token) {
      if (token === writeToken) return;
      writeToken = token;
      // Events rejected on the old path can land on the new one. (Before
      // hydration, the start sequence's own reconcile reads the new token.)
      if (hydrated) void reconcile();
    },
    reconcile,
    dropRefused,
    dispose,
  };
};
