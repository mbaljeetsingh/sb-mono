// Starting a match without a connection. Setup hands the row to
// create_match; when the server can't be reached the row waits on the device
// (`sb:pending-create:{id}`) and the court opens anyway, scoring into the
// local event log. The row is sent when the device is back online, before
// any of its events: an event can't land on a match the server doesn't have.
//
// The device makes the match's owner key itself and keeps it before the
// first call, so the call can be sent again: the same id with the same key
// is the same match, and an answer lost on the way costs nothing.
//
// A queued row leaves the device only when the server has it. One the
// server turns down, or whose account isn't signed in here any more, stays
// with its points and is reported (`onStuck`); it is sent again when the
// account on the device changes, and when the app next starts.
//
// The owner and the club are in the queued row and the server sets them from
// the caller when it finally runs, so a co-scorer can never claim the match:
// nobody else holds the row, and nobody else has the match id until this
// device shares it.

import type { Json } from '@sb/shared';
import { clearLocalMatch, markCreated, readOwnerKey } from './local-matches';
import type {
  MatchRowInsert,
  MatchRowRecord,
  MatchRowUpdate,
  RemoteError,
  SyncSupabaseClient,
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

/** Why a queued match can't be sent as things stand. `signed-out`: the
 *  account that started it isn't signed in on this device; `refused`: the
 *  server turned the row down (a club role gone, a club deleted). */
export type QueuedMatchProblem = 'signed-out' | 'refused';

/** One create_match call: the server's answer, or why there isn't one. */
type Attempt =
  | { kind: 'created' }
  /** No answer, or one that may differ next time (offline, a dropped
   *  connection, a timeout or restart on the server). */
  | { kind: 'retryable' }
  /** Not sent: started by an account that isn't the one signed in here. */
  | { kind: 'held' }
  /** An answer no retry changes (a club role gone, a bad row). */
  | { kind: 'refused'; error: RemoteError };

/** What became of a queued row: `sent`, `waiting` for a connection (so the
 *  rows after it wait too), or `stuck` until something else changes. */
type Sent = 'sent' | 'waiting' | 'stuck';

/**
 * Answers from the server that sending the same row again can't change: not
 * allowed (42501), a row the table won't take (classes 22 and 23: a bad
 * value, a club that is gone) and an exception the function raised (P0001).
 * Every other code (a statement timeout, a restart, a function mid-deploy)
 * is tried again: dropping a played match for one of those loses it.
 */
export const isFinalError = (error: RemoteError): boolean => {
  const code = error.code ?? '';
  return (
    code === '42501' || code === 'P0001' || /^2[23][0-9A-Z]{3}$/.test(code)
  );
};

/** An owner key as the server makes them: 18 random bytes, URL-safe base64
 *  (24 characters, 144 bits). */
const newOwnerKey = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_');
};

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
    rally_shots: null,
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
  /** Send every queued row (on start, and when the device is back online).
   *  Resolves true while one still waits for the server to answer. */
  flushAll(): Promise<boolean>;
  /** Send every queued row, the stuck ones too: the account signed in on
   *  this device has changed. */
  retryAll(): Promise<boolean>;
  /** Change a row that still waits here (its names, format or look): the
   *  edit goes up with the row. Resolves false when the server has the row
   *  by now, so the edit is the caller's to send there. */
  amend(matchId: string, patch: MatchRowUpdate): Promise<boolean>;
  /** Drop a match that waits here (it was deleted): from this device, and
   *  from the server if a call for it lands after all. Resolves false when
   *  the match isn't queued. */
  discard(matchId: string): Promise<boolean>;
  /** The rows waiting on this device with when each was last scored here,
   *  latest first. */
  list(): Promise<{ row: MatchRowInsert; at: number }[]>;
};

export type MatchCreatorOptions = {
  supabase: SyncSupabaseClient;
  store: KeyValueStore;
  connectivity: Connectivity;
  /** The server took a queued row: re-read the match, push its events. */
  onCreated?: (matchId: string) => void;
  /** A queued row can't be sent as things stand; it stays on the device.
   *  Once per match and reason. */
  onStuck?: (matchId: string, problem: QueuedMatchProblem) => void;
  timeoutMs?: number;
};

export const createMatchCreator = ({
  supabase,
  store,
  connectivity,
  onCreated,
  onStuck,
  timeoutMs = CREATE_TIMEOUT_MS,
}: MatchCreatorOptions): MatchCreator => {
  // One create_match per match at a time: a second caller shares the answer.
  const inFlight = new Map<string, Promise<Attempt>>();
  // Rows that can't be sent as things stand: each is reported once, and a
  // refused one isn't sent again until the account changes.
  const stuck = new Map<string, QueuedMatchProblem>();
  // Ids this tab has seen waiting. One found gone was sent (here, or by
  // another tab of the app), and its court hears of it once.
  const seenQueued = new Set<string>();
  // Deleted while a call for them was out.
  const discarded = new Set<string>();
  // Ids a call from this tab put on the server.
  const created = new Set<string>();

  /** Who is signed in here. Throws when the session couldn't be read (its
   *  refresh failed): that is not the same as nobody. */
  const currentUserId = async (): Promise<string | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session?.user?.id ?? null;
  };

  /** The match's owner key, made here before the first call. */
  const ownerKeyFor = async (matchId: string): Promise<string> => {
    const kept = await readOwnerKey(store, matchId);
    if (kept) return kept;
    const key = newOwnerKey();
    await store.set(storageKeys.ownerKey(matchId), key);
    return key;
  };

  const call = async (row: MatchRowInsert): Promise<Attempt> => {
    try {
      // The server makes the caller the owner. Sent as anyone but the
      // account that started it, a club match is refused and any other
      // lands with the wrong owner, or with none.
      if (row.owner_id && (await currentUserId()) !== row.owner_id)
        return { kind: 'held' };
      const key = await ownerKeyFor(row.id);
      const { data, error } = await supabase.rpc('create_match', {
        // `owner_key` isn't a column: create_match reads it from the payload.
        p_match: { ...row, owner_key: key } as unknown as Json,
      });
      if (error) {
        console.warn('[sync] create_match failed', error);
        if (error.code === '23505') {
          // The id is taken, and not with this device's key: a server from
          // before devices brought their own made it, on a call whose answer
          // was lost. The match exists; its key went with that answer (a
          // signed-in owner, or a club, doesn't need it).
          await store.del(storageKeys.ownerKey(row.id));
          return { kind: 'created' };
        }
        return isFinalError(error)
          ? { kind: 'refused', error }
          : { kind: 'retryable' };
      }
      if (typeof data !== 'string') return { kind: 'retryable' };
      // The server's word: one from before device keys answers with its own.
      if (data !== key) await store.set(storageKeys.ownerKey(row.id), data);
      return { kind: 'created' };
    } catch (error: unknown) {
      console.warn('[sync] create_match failed', error);
      return { kind: 'retryable' };
    }
  };

  /** One call for the row, sharing any already out. A queued row leaves the
   *  queue once the server has it, and only then. */
  const attempt = (row: MatchRowInsert): Promise<Attempt> => {
    const running = inFlight.get(row.id);
    if (running) return running;
    const next = call(row).then(async (result) => {
      if (result.kind === 'created') {
        created.add(row.id);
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
    seenQueued.add(row.id);
    await store.set(storageKeys.pendingCreate(row.id), row);
    // The court shows the names and format offline from the saved row.
    await store.set(storageKeys.matchRow(row.id), rowFromInsert(row));
  };

  /** The row is on the server: tell its court, once. */
  const markSent = (matchId: string) => {
    stuck.delete(matchId);
    if (seenQueued.delete(matchId)) onCreated?.(matchId);
  };

  /** Act on the answer to a queued row. */
  const settle = (matchId: string, result: Attempt): Sent => {
    // Deleted meanwhile: discard() deals with the answer.
    if (discarded.has(matchId)) return 'sent';
    if (result.kind === 'retryable') return 'waiting';
    if (result.kind === 'created') {
      markSent(matchId);
      return 'sent';
    }
    const problem = result.kind === 'held' ? 'signed-out' : 'refused';
    if (result.kind === 'refused') {
      // Its events can't land either; they wait with it on this device.
      console.warn('[sync] the server refused a queued match', result.error);
    }
    if (stuck.get(matchId) !== problem) {
      stuck.set(matchId, problem);
      onStuck?.(matchId, problem);
    }
    return 'stuck';
  };

  const send = async (matchId: string): Promise<Sent> => {
    // A call still out: its answer decides, then the queue is read again.
    const running = inFlight.get(matchId);
    if (running) await running;
    let row: MatchRowInsert | undefined;
    try {
      row = await store.get<MatchRowInsert>(storageKeys.pendingCreate(matchId));
    } catch (error: unknown) {
      console.warn('[sync] reading a queued match failed', error);
      return 'waiting';
    }
    if (!row) {
      markSent(matchId);
      return 'sent';
    }
    seenQueued.add(matchId);
    if (!connectivity.isOnline()) return 'waiting';
    if (stuck.get(matchId) === 'refused') return 'stuck';
    return settle(matchId, await attempt(row));
  };

  /** Take a match off the server, if it is there: one this device gave up
   *  on (deleted, or reported as not saved) whose call may have landed all
   *  the same. Best effort; the usual answer is that there is no such match. */
  const takeBack = async (matchId: string, key: string | null) => {
    await supabase.rpc('delete_match', {
      p_match_id: matchId,
      p_key: key ?? undefined,
    });
  };
  const warnTakeBack = (error: unknown) =>
    console.warn('[sync] removing an unsaved match failed', error);

  const create = async (
    row: MatchRowInsert,
    { canQueue = false } = {}
  ): Promise<CreateOutcome> => {
    if (!canQueue) {
      const result = await attempt(row);
      if (result.kind === 'created') {
        await markCreated(store, row.id);
        return 'created';
      }
      // The caller is told it wasn't saved and starts again under a new id,
      // so the key made for this one has no use here.
      const key = await readOwnerKey(store, row.id).catch(() => null);
      await store.del(storageKeys.ownerKey(row.id)).catch(() => undefined);
      if (result.kind === 'refused') throw result.error;
      // No answer isn't a no: the call may have landed. An empty match must
      // not stay behind (in a club it would count as one never played).
      if (result.kind === 'retryable' && connectivity.isOnline())
        void takeBack(row.id, key).catch(warnTakeBack);
      throw new Error(
        result.kind === 'held'
          ? 'Sign in again to save this match'
          : "create_match didn't answer"
      );
    }
    // Created here either way: the court is this device's from now on. And
    // queued before the call, so a tab closed while it is out loses nothing.
    await markCreated(store, row.id);
    await queue(row);
    if (!connectivity.isOnline()) return 'queued';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });
    const running = attempt(row);
    const result = await Promise.race([running, timedOut]);
    clearTimeout(timer);
    if (result === 'timeout') {
      // Answered after setup moved on: the court hears then.
      void running.then((late) => settle(row.id, late));
      return 'queued';
    }
    if (result.kind === 'created') {
      // The court isn't open yet: nothing to tell.
      seenQueued.delete(row.id);
      return 'created';
    }
    if (result.kind === 'refused') {
      // Nothing was scored: setup says so and keeps the form.
      seenQueued.delete(row.id);
      await clearLocalMatch(store, row.id).catch(() => undefined);
      throw result.error;
    }
    settle(row.id, result);
    return 'queued';
  };

  const discard = async (matchId: string): Promise<boolean> => {
    if (!(await isCreatePending(store, matchId))) return false;
    const key = await readOwnerKey(store, matchId);
    const running = inFlight.get(matchId);
    if (running) discarded.add(matchId);
    seenQueued.delete(matchId);
    stuck.delete(matchId);
    await clearLocalMatch(store, matchId);
    // The server may have the row all the same: a call still out lands, or
    // one landed and its answer was lost.
    const removeFromServer = async () => {
      await takeBack(matchId, (await readOwnerKey(store, matchId)) ?? key);
      await clearLocalMatch(store, matchId);
    };
    if (running) {
      void running
        .then((result) =>
          result.kind === 'created' ? removeFromServer() : undefined
        )
        .catch(warnTakeBack)
        .finally(() => discarded.delete(matchId));
    } else if (connectivity.isOnline()) {
      void removeFromServer().catch(warnTakeBack);
    }
    return true;
  };

  const amend = async (
    matchId: string,
    patch: MatchRowUpdate
  ): Promise<boolean> => {
    // A call that is out carries the row as it was: its answer first.
    await inFlight.get(matchId);
    const key = storageKeys.pendingCreate(matchId);
    const row = await store.get<MatchRowInsert>(key);
    if (!row) return false;
    await store.set(key, { ...row, ...patch });
    // A call that went out while that was written may have read the row
    // before the edit. If the server took it, nothing waits here any more.
    const late = await inFlight.get(matchId);
    if (late?.kind === 'created' || created.has(matchId)) {
      await store.del(key);
      return false;
    }
    return true;
  };

  const queuedIds = async (): Promise<string[]> =>
    idsWithPrefix(await store.keys(), PENDING_CREATE_PREFIX);

  const flushAll = async () => {
    let ids: string[];
    try {
      ids = await queuedIds();
    } catch (error: unknown) {
      console.warn('[sync] listing queued matches failed', error);
      return false;
    }
    // One at a time, and none after one that found no connection: a dead
    // network shouldn't fan out a request per match. A stuck one doesn't
    // hold up the rest.
    for (const id of ids) if ((await send(id)) === 'waiting') return true;
    return false;
  };

  const list = async () => {
    const rows = await Promise.all(
      (await queuedIds()).map(async (id) => {
        const [row, at] = await Promise.all([
          store.get<MatchRowInsert>(storageKeys.pendingCreate(id)),
          store.get<unknown>(storageKeys.scored(id)),
        ]);
        return row ? { row, at: typeof at === 'number' ? at : 0 } : null;
      })
    );
    return rows.filter((entry) => entry !== null).sort((a, b) => b.at - a.at);
  };

  return {
    create,
    flush: async (matchId) => (await send(matchId)) === 'sent',
    flushAll,
    retryAll: () => {
      stuck.clear();
      return flushAll();
    },
    amend,
    discard,
    list,
  };
};
