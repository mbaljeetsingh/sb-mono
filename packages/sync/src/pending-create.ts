// Starting a match without a connection. Setup hands the row to
// create_match; when the server can't be reached the row waits on the device
// (`sb:pending-create:{id}`) and the court opens anyway, scoring into the
// local event log. The row is sent when the device is back online, before
// any of its events: an event can't land on a match the server doesn't have.
//
// The owner and the club are in the queued row and the server sets them from
// the caller when it finally runs, so a co-scorer can never claim the match:
// nobody else holds the row, and nobody else has the match id until this
// device shares it.

import type { Json } from '@sb/shared';
import { markCreated } from './local-matches';
import {
  type MatchRowInsert,
  type MatchRowRecord,
  type RemoteError,
  type SyncSupabaseClient,
  isTerminalError,
} from './remote/client';
import {
  PENDING_CREATE_PREFIX,
  idsWithPrefix,
  storageKeys,
} from './storage/keys';
import type { Connectivity, KeyValueStore } from './types';

/** How long setup waits for create_match before opening the court with the
 *  row queued. The request keeps going: if it lands, nothing is sent twice. */
export const CREATE_TIMEOUT_MS = 6_000;

/** `created`: the server has the row. `queued`: it waits on this device. */
export type CreateOutcome = 'created' | 'queued';

/** One create_match call: the server's answer, or why there isn't one. */
type Attempt =
  | { kind: 'created' }
  /** No answer (offline, a dropped connection): try again later. */
  | { kind: 'retryable' }
  /** An answer no retry changes (a club role gone, a bad row). */
  | { kind: 'refused'; error: RemoteError };

/** The row a court shows until the server's arrives: the queued insert with
 *  the table's defaults. Its `updated_at` is older than any server row, so
 *  the server's replaces it whatever this device's clock says. */
export const rowFromInsert = (
  row: MatchRowInsert,
  now = Date.now()
): MatchRowRecord => {
  const at = new Date(now).toISOString();
  return {
    active_scorer_at: null,
    active_scorer_device_id: null,
    category: null,
    club_id: null,
    club_players: null,
    colors: { a: '#dc2626', b: '#2563eb' },
    config: {},
    court_label: null,
    created_at: at,
    ended_at: null,
    event_name: null,
    is_doubles: false,
    keys_reset_at: null,
    overlay_theme_id: '',
    owner_id: null,
    players: {},
    round: null,
    started_at: null,
    team_name_a: null,
    team_name_b: null,
    updated_at: new Date(0).toISOString(),
    venue: null,
    ...row,
  };
};

/** Whether this device holds a match row the server doesn't have yet. */
export const isCreatePending = async (
  store: KeyValueStore,
  matchId: string
): Promise<boolean> =>
  (await store.get(storageKeys.pendingCreate(matchId))) != null;

export type MatchCreator = {
  /** Create the match. With `canQueue`, queue it when the server can't be
   *  reached (or doesn't answer in time); without, throw then too. Throws
   *  when the server refuses it: retrying can't change that. */
  create(
    row: MatchRowInsert,
    options?: { canQueue?: boolean }
  ): Promise<CreateOutcome>;
  /** Send the queued row of a match, if there is one. Resolves true once the
   *  server has it (or nothing is queued), false while it still waits. */
  flush(matchId: string): Promise<boolean>;
  /** Send every queued row (on start, and when the device is back online). */
  flushAll(): Promise<void>;
};

export type MatchCreatorOptions = {
  supabase: SyncSupabaseClient;
  store: KeyValueStore;
  connectivity: Connectivity;
  /** The server took a queued row: re-read the match, push its events. */
  onCreated?: (matchId: string) => void;
  timeoutMs?: number;
};

export const createMatchCreator = ({
  supabase,
  store,
  connectivity,
  onCreated,
  timeoutMs = CREATE_TIMEOUT_MS,
}: MatchCreatorOptions): MatchCreator => {
  // One create_match per match at a time. A call setup stopped waiting for
  // is still here: a second one would find the row taken and lose the owner
  // key the first is about to return.
  const inFlight = new Map<string, Promise<Attempt>>();

  const call = async (row: MatchRowInsert): Promise<Attempt> => {
    try {
      const { data, error } = await supabase.rpc('create_match', {
        p_match: row as unknown as Json,
      });
      if (error) {
        console.warn('[sync] create_match failed', error);
        // The id is new to the server unless an earlier call made it, whose
        // answer was lost: the match exists. Its owner key is lost with
        // that answer; a signed-in owner (or a club) doesn't need it.
        if (error.code === '23505') return { kind: 'created' };
        return isTerminalError(error)
          ? { kind: 'refused', error }
          : { kind: 'retryable' };
      }
      if (typeof data !== 'string') return { kind: 'retryable' };
      await store.set(storageKeys.ownerKey(row.id), data);
      return { kind: 'created' };
    } catch (error: unknown) {
      console.warn('[sync] create_match failed', error);
      return { kind: 'retryable' };
    }
  };

  /** One call for the row, sharing any already out. A queued row leaves the
   *  queue once the server has it, or has refused it for good. */
  const attempt = (row: MatchRowInsert): Promise<Attempt> => {
    const running = inFlight.get(row.id);
    if (running) return running;
    const next = call(row).then(async (result) => {
      if (result.kind !== 'retryable') {
        await store
          .del(storageKeys.pendingCreate(row.id))
          .catch((error: unknown) =>
            console.warn('[sync] clearing a queued match failed', error)
          );
      }
      return result;
    });
    inFlight.set(row.id, next);
    void next.finally(() => inFlight.delete(row.id));
    return next;
  };

  const queue = async (row: MatchRowInsert) => {
    await store.set(storageKeys.pendingCreate(row.id), row);
    // The court shows the names and format offline from the saved row.
    await store.set(storageKeys.matchRow(row.id), rowFromInsert(row));
  };

  const flush = async (matchId: string): Promise<boolean> => {
    // A call still out: its answer decides, then the queue is read again.
    const running = inFlight.get(matchId);
    if (running) await running;
    let row: MatchRowInsert | undefined;
    try {
      row = await store.get<MatchRowInsert>(storageKeys.pendingCreate(matchId));
    } catch (error: unknown) {
      console.warn('[sync] reading a queued match failed', error);
      return false;
    }
    if (!row) return true;
    if (!connectivity.isOnline()) return false;
    const result = await attempt(row);
    if (result.kind === 'retryable') return false;
    if (result.kind === 'refused') {
      // Its events can't land either; they stay on this device.
      console.warn('[sync] the server refused a queued match', result.error);
    }
    onCreated?.(matchId);
    return true;
  };

  const create = async (
    row: MatchRowInsert,
    { canQueue = false } = {}
  ): Promise<CreateOutcome> => {
    if (!canQueue) {
      const result = await attempt(row);
      if (result.kind === 'refused') throw result.error;
      if (result.kind === 'retryable')
        throw new Error("create_match didn't answer");
      await markCreated(store, row.id);
      return 'created';
    }
    // Created here either way: the court is this device's from now on.
    await markCreated(store, row.id);
    if (!connectivity.isOnline()) {
      await queue(row);
      return 'queued';
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });
    const running = attempt(row);
    const result = await Promise.race([running, timedOut]);
    clearTimeout(timer);
    if (result !== 'timeout' && result.kind === 'created') return 'created';
    if (result !== 'timeout' && result.kind === 'refused') {
      await store.del(storageKeys.scored(row.id)).catch(() => undefined);
      throw result.error;
    }
    await queue(row);
    // Answered after setup moved on: the row is in. Whatever the answer,
    // the queue now reflects it (or a flush sends the row again).
    if (result === 'timeout') {
      void running.then(async (late) => {
        if (late.kind === 'retryable') return;
        await store
          .del(storageKeys.pendingCreate(row.id))
          .catch(() => undefined);
        onCreated?.(row.id);
      });
    }
    return 'queued';
  };

  const flushAll = async () => {
    let ids: string[];
    try {
      ids = idsWithPrefix(await store.keys(), PENDING_CREATE_PREFIX);
    } catch (error: unknown) {
      console.warn('[sync] listing queued matches failed', error);
      return;
    }
    // One at a time: a dead network shouldn't fan out a request per match.
    for (const id of ids) if (!(await flush(id))) return;
  };

  return { create, flush, flushAll };
};
