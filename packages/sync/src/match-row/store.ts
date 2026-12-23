// One live `matches` row per match: fetched once, kept current by a single
// realtime channel (INSERT / UPDATE / DELETE), and exposed as the slices
// surfaces use — meta, format, theme choice, active scorer, ended state, and
// what write access needs. Writers UPDATE only the columns they own (never
// upsert: /new is the only creator of rows, and a partial upsert once
// stomped sport_preset on every theme change).
//
// Optimistic writes sit in a per-column overlay until their UPDATE settles,
// so an unrelated realtime UPDATE (the active-scorer trigger, another device's
// theme change) carrying the old value can't flicker an edit back. Rows older
// than the one held (by the trigger-maintained `updated_at`) are ignored, so
// a slow fetch can't overwrite a newer realtime row. (The rallies' shots alone
// don't move it: a fetch under way as they're saved can hide them until the
// next row.)
//
// An edit the server couldn't be reached for waits on the device
// (`sb:pending-update:{id}`), shown over the server's row, and is sent when
// the device is back online. It holds one value per column, the latest, so
// sending it twice changes nothing. (Of the rallies' shots, that's every count
// that changed: the server puts them over the ones it has.)

import type { SportPresetId } from '@sb/engine';
import type { Json } from '@sb/shared';
import { SYNC_RETRY_INTERVAL_MS } from '../event-log';
import { createObservable } from '../internal/observable';
import { readOwnerKey } from '../local-matches';
import { isCreatePending, isFinalError } from '../pending-create';
import { storageKeys } from '../storage/keys';
import {
  type MatchRowRecord,
  type MatchRowUpdate,
  type SyncSupabaseClient,
  channelSuffix,
} from '../remote/client';
import type { Connectivity, KeyValueStore, ReadableStore } from '../types';
import {
  type ActiveScorer,
  DEFAULT_FORMAT,
  DEFAULT_META,
  DEFAULT_THEME,
  NO_RALLY_SHOTS,
  type MatchFormat,
  type MatchMeta,
  type RallyShots,
  type RallyShotsPatch,
  type ThemeChoice,
  formatFromRow,
  isPresetId,
  keep,
  metaFromRow,
  rallyShotsFromRow,
  scorerFromRow,
  themeFromRow,
  withEdit,
} from './derive';

export type MatchRowStatus =
  /** First fetch hasn't answered. */
  | 'loading'
  | 'ready'
  /** Fetch answered: no such row (not created yet, or a bad URL). */
  | 'missing'
  /** Fetch failed. Treated as anonymous-open; the server still enforces access. */
  | 'error';

export type MatchRowSnapshot = {
  status: MatchRowStatus;
  /** `status !== 'loading'` — set even after a failed fetch, so nothing gating on it hangs. */
  loaded: boolean;
  /** The row with in-flight edits applied; null until fetched / when missing. */
  row: MatchRowRecord | null;
  meta: MatchMeta;
  format: MatchFormat;
  theme: ThemeChoice;
  rallyShots: RallyShots;
  scorer: ActiveScorer;
  isEnded: boolean;
  /** `matches.started_at` in ms — the replay / video-sync anchor. */
  startedAt: number | null;
  /** `auth.uid()` read together with the row, so ownership never races auth hydration. */
  authUid: string | null;
  /** The row was deleted while open. Bounce writers off /control. */
  deleted: boolean;
  role: MatchRole | null;
  /** `role` is settled: the row, this device's key and any key check are in. */
  isRoleKnown: boolean;
  /** The key this device writes with: its owner key, else a presented scorer
   *  key. Null for a signed-in owner without one (direct writes) and viewers.
   *  On a club match '' for anyone but the owner: their writes go through the
   *  server's functions, which know a club admin by account. */
  key: string | null;
};

/** What this device may do with the match: 'owner' (signed-in owner, the
 *  owner key, or on a club match the club's owner and admins) scores, edits
 *  and deletes; 'scorer' (the hand-over key) scores until the match ends;
 *  null watches. */
export type MatchRole = 'owner' | 'scorer';

/** A row write or RPC that didn't land; `cause` holds the PostgREST error. */
export class MatchUpdateError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'MatchUpdateError';
  }
}

export interface MatchRowStore extends ReadableStore<MatchRowSnapshot> {
  readonly matchId: string;
  /** Subscribe to realtime and fetch. Idempotent. */
  start(): void;
  whenLoaded(): Promise<void>;
  /** Re-read the row (also runs on every realtime (re)join). */
  refresh(): Promise<void>;
  /** Names, players, doubles, tournament fields — only the keys given. Text is
   *  trimmed, blanks stored as null. Never writes sport columns. Like the
   *  format and the theme, it resolves once the server has the edit or it
   *  waits on this device for a connection, and rejects when refused. */
  updateMeta(patch: Partial<MatchMeta>): Promise<void>;
  /** `sport_preset` and/or `config` ({ gamesToWin }). */
  updateFormat(patch: Partial<MatchFormat>): Promise<void>;
  updateTheme(patch: Partial<ThemeChoice>): Promise<void>;
  updateRallyShots(patch: RallyShotsPatch): Promise<void>;
  /**
   * Stamp or clear `ended_at` when the engine's matchOver flips. Ending
   * revokes token-path co-scorers server-side; clearing (a correction that
   * un-finishes the match) re-opens it.
   */
  setEnded(isEnded: boolean): Promise<void>;
  /** Take the active-scorer slot (`claim_scoring`), with this device's key. */
  claimScoring(): Promise<boolean>;
  /** Owner only: the scorer key for the hand-over QR, minted on first ask.
   *  `reset` replaces it, which revokes every copy handed out so far. */
  scorerKey(reset?: boolean): Promise<string>;
  /** A scorer key this tab was handed (`?wt=`); checked with the server. */
  presentKey(key: string | null): void;
  /** Ask the server for this device's role again: a write was refused (a
   *  club admin demoted, a scorer link reset). Resolves with its answer, null
   *  for no role, or undefined when it couldn't be asked (offline, signed
   *  out, nothing to ask, overtaken by a newer check). */
  recheckRole(): Promise<MatchRole | null | undefined>;
  /** Send the edits that wait on this device. Resolves true when none wait
   *  any more, false while the server still can't be reached. */
  flushEdits(): Promise<boolean>;
  dispose(): void;
}

export type MatchRowStoreOptions = {
  matchId: string;
  supabase: SyncSupabaseClient;
  /** Where this device's owner keys live (`sb:owner-key:{id}`). */
  store: KeyValueStore;
  deviceId: string;
  /** Offline at start: show the saved row at once instead of after the
   *  fetch's retries give up. */
  connectivity?: Connectivity;
  /** The server answered that this device may not write here (no club
   *  role, a dead scorer key): writes it refused can be let go. */
  onNoRole?: () => void;
  /** Change this match's row while it still waits on the device for the
   *  server (started offline): the edit goes up with it. Resolves false
   *  when the row is on the server by now. */
  amendQueued?: (patch: MatchRowUpdate) => Promise<boolean>;
  now?: () => number;
};

const MATCH_COLUMNS = '*';

const INITIAL = (deviceId: string): MatchRowSnapshot => ({
  status: 'loading',
  loaded: false,
  row: null,
  meta: DEFAULT_META,
  format: DEFAULT_FORMAT,
  theme: DEFAULT_THEME,
  rallyShots: NO_RALLY_SHOTS,
  scorer: scorerFromRow(null, deviceId),
  isEnded: false,
  startedAt: null,
  authUid: null,
  deleted: false,
  role: null,
  isRoleKnown: false,
  key: null,
});

const time = (iso: string | null | undefined) =>
  iso ? Date.parse(iso) : Number.NaN;

const blankToNull = (s: string) => s.trim() || null;

export const createMatchRowStore = ({
  matchId,
  supabase,
  store,
  deviceId,
  connectivity,
  onNoRole,
  amendQueued,
  now = Date.now,
}: MatchRowStoreOptions): MatchRowStore => {
  const state = createObservable(INITIAL(deviceId));
  let status: MatchRowStatus = 'loading';
  let serverRow: MatchRowRecord | null = null;
  let overlay: MatchRowUpdate = {};
  const overlayOwner = new Map<keyof MatchRowUpdate, number>();
  let writeSeq = 0;
  // Edits the server hasn't taken yet (see the top of the file).
  let waiting: MatchRowUpdate = {};
  let loadingEdits: Promise<void> | null = null;
  let flushing: Promise<boolean> | null = null;
  let editRetry: ReturnType<typeof setTimeout> | null = null;
  let authUid: string | null = null;
  let deleted = false;
  // Keys: outside a club the owner key is trusted as is (create_match gave
  // it to this device and it can't be revoked). A club match asks the
  // server: its owner and admins are known by account, and a device's owner
  // key counts for nothing there, so a demoted admin's phone keeps no
  // rights. A presented scorer key is asked about too.
  let ownerKey: string | null = null;
  let isOwnerKeyLoaded = false;
  // Started here offline, its row still queued: this device made the match
  // and is its owner, though the server can't say so yet.
  let isPendingCreate = false;
  let presentedKey: string | null = null;
  let serverRole: MatchRole | null = null;
  let isServerRoleChecked = true;
  // What the last role check asked (account and key), so it runs once per
  // change; undefined forces the next one.
  let askedFor: string | null | undefined = null;
  let roleSeq = 0;
  // A failed check asks again after a pause, longer each time it fails.
  let roleRetry: ReturnType<typeof setTimeout> | null = null;
  let roleFailures = 0;

  let started = false;
  let disposed = false;
  let realtime: ReturnType<SyncSupabaseClient['channel']> | null = null;
  let unsubscribeAuth: (() => void) | null = null;
  let unsubscribeOnline: (() => void) | null = null;
  let markLoaded: () => void = () => {};
  const loadedPromise = new Promise<void>((resolve) => {
    markLoaded = resolve;
  });

  const emit = () => {
    const prev = state.getSnapshot();
    const row = serverRow
      ? withEdit(serverRow, { ...waiting, ...overlay })
      : null;
    const format = row ? formatFromRow(row, prev.format) : prev.format;
    const isClubMatch = !!row?.club_id;
    const isSignedInOwner = !!authUid && row?.owner_id === authUid;
    const isKeyOwner = !isClubMatch && !!ownerKey;
    const role: MatchRole | null =
      isSignedInOwner || isKeyOwner || isPendingCreate ? 'owner' : serverRole;
    const next: MatchRowSnapshot = {
      status,
      loaded: status !== 'loading',
      row,
      meta: keep(prev.meta, row ? metaFromRow(row) : DEFAULT_META),
      format: keep(prev.format, format),
      theme: keep(prev.theme, row ? themeFromRow(row) : DEFAULT_THEME),
      rallyShots: keep(
        prev.rallyShots,
        row ? rallyShotsFromRow(row) : NO_RALLY_SHOTS
      ),
      scorer: keep(prev.scorer, scorerFromRow(row, deviceId)),
      isEnded: !!row?.ended_at,
      startedAt: row?.started_at ? time(row.started_at) : null,
      authUid,
      deleted,
      role,
      isRoleKnown:
        status !== 'loading' &&
        isOwnerKeyLoaded &&
        (isSignedInOwner ||
          isKeyOwner ||
          isPendingCreate ||
          isServerRoleChecked),
      key: isClubMatch
        ? isSignedInOwner
          ? null
          : (presentedKey ?? '')
        : (ownerKey ?? presentedKey),
    };
    const changed = (Object.keys(next) as (keyof MatchRowSnapshot)[]).some(
      (k) =>
        k === 'row'
          ? JSON.stringify(prev.row) !== JSON.stringify(next.row)
          : prev[k] !== next[k]
    );
    if (changed) state.set(next);
    if (status !== 'loading') markLoaded();
    if (roleQuestion() !== askedFor) void checkRole();
  };

  /** What to ask the server about this device's role, or null when nothing
   *  needs asking: a club match for anyone signed in but its owner (an
   *  admin?) or holding a scorer key; another match only for a scorer key
   *  without the owner key. */
  const roleQuestion = (): string | null => {
    if (!serverRow || isPendingCreate) return null;
    if (serverRow.club_id) {
      if (authUid && serverRow.owner_id === authUid) return null;
      if (!authUid && !presentedKey) return null;
      return `${authUid ?? ''}|${presentedKey ?? ''}`;
    }
    if (!presentedKey || ownerKey) return null;
    return `|${presentedKey}`;
  };

  /** The key a write sends: on a club match only a presented scorer key (an
   *  owner key counts for nothing there; the server knows admins by account),
   *  elsewhere the owner key first. */
  const writeKey = () =>
    serverRow?.club_id ? presentedKey : (ownerKey ?? presentedKey);

  /** Ask the server what this device may do. Offline, a scorer key is
   *  assumed to score and a club role stays unknown (scoring optimistically):
   *  writes are re-checked on the server anyway. */
  const checkRole = async (): Promise<MatchRole | null | undefined> => {
    const question = roleQuestion();
    askedFor = question;
    const seq = ++roleSeq;
    if (question === null) {
      serverRole = null;
      isServerRoleChecked = true;
      emit();
      return undefined;
    }
    isServerRoleChecked = false;
    emit();
    const isClub = !!serverRow?.club_id;
    const { data, error } = await supabase.rpc('match_role', {
      p_match_id: matchId,
      p_key: presentedKey ?? undefined,
    });
    if (seq !== roleSeq || disposed) return undefined;
    if (error) {
      console.warn('[sync] checking the match role failed', error);
      if (!isClub) {
        serverRole = 'scorer';
        isServerRoleChecked = true;
      }
      // Not straight away (emit would ask again at once): after a pause.
      roleFailures += 1;
      if (roleRetry) clearTimeout(roleRetry);
      roleRetry = setTimeout(
        () => {
          roleRetry = null;
          if (disposed || askedFor !== question) return;
          askedFor = undefined;
          emit();
        },
        Math.min(60_000, 2_000 * 2 ** (roleFailures - 1))
      );
      emit();
      return undefined;
    }
    roleFailures = 0;
    serverRole = data === 'owner' || data === 'scorer' ? data : null;
    isServerRoleChecked = true;
    emit();
    if (serverRole === null) onNoRole?.();
    return serverRole;
  };

  // One re-check at a time: a batch of refused writes asks once.
  let rechecking: Promise<MatchRole | null | undefined> | null = null;
  const recheckRole = () => {
    if (disposed) return Promise.resolve(undefined);
    rechecking ??= checkRole().finally(() => {
      rechecking = null;
    });
    return rechecking;
  };

  // The last row seen, kept on the device for a reload without a connection.
  const rowKey = storageKeys.matchRow(matchId);
  const saveRow = (row: MatchRowRecord) =>
    store.set(rowKey, row).catch((error: unknown) => {
      console.warn('[sync] saving the match row failed', error);
    });
  const forgetRow = () =>
    store.del(rowKey).catch((error: unknown) => {
      console.warn('[sync] clearing the saved match row failed', error);
    });
  const readSavedRow = () =>
    store.get<MatchRowRecord>(rowKey).catch((error: unknown) => {
      console.warn('[sync] reading the saved match row failed', error);
      return undefined;
    });

  /** Accept a server row unless it's older than the one held. */
  const applyServerRow = (row: MatchRowRecord) => {
    if (row.id !== matchId) return;
    // A reset scorer key: the key held here may be dead now.
    if (
      serverRow &&
      row.keys_reset_at !== serverRow.keys_reset_at &&
      presentedKey
    )
      askedFor = undefined;
    const incoming = time(row.updated_at);
    const current = time(serverRow?.updated_at);
    if (
      Number.isFinite(incoming) &&
      Number.isFinite(current) &&
      incoming < current
    )
      return;
    // Realtime leaves out a big value that didn't change: the shots of a long
    // match's rallies.
    serverRow = { ...serverRow, ...row };
    status = 'ready';
    void saveRow(serverRow);
  };

  /** Use the saved row while nothing better has arrived. */
  const useSavedRow = async () => {
    const saved = await readSavedRow();
    if (disposed || serverRow || status !== 'loading') return false;
    if (saved?.id !== matchId) return false;
    serverRow = saved;
    status = 'ready';
    return true;
  };

  /** This device's owner key, and whether the row still waits here. Read
   *  again on every refresh: a queued row sent since brings its key. */
  const readLocal = async () => {
    const [key, isPending] = await Promise.all([
      readOwnerKey(store, matchId),
      isCreatePending(store, matchId),
    ]).catch((error: unknown) => {
      console.warn('[sync] reading the owner key failed', error);
      return [ownerKey, isPendingCreate] as const;
    });
    await loadEdits();
    if (disposed) return;
    ownerKey = key;
    isPendingCreate = isPending;
    isOwnerKeyLoaded = true;
  };

  const refresh = async () => {
    if (disposed) return;
    await readLocal();
    if (disposed) return;
    // Offline, or a row the server doesn't have yet: the saved row now.
    const isOffline = !!connectivity && !connectivity.isOnline();
    if (status === 'loading' && (isOffline || isPendingCreate)) {
      await useSavedRow();
    }
    emit();
    const [session, result] = await Promise.all([
      supabase.auth.getSession(),
      supabase
        .from('matches')
        .select(MATCH_COLUMNS)
        .eq('id', matchId)
        .maybeSingle(),
    ]).catch((error: unknown) => [null, { data: null, error }] as const);
    if (disposed) return;
    if (session) authUid = session.data.session?.user?.id ?? null;
    if (result.error) {
      console.warn(
        '[sync] fetching match row failed; assuming anonymous-open',
        result.error
      );
      if (status === 'loading') {
        // Offline: show the row this device saw last, if it has one.
        const isSaved = await useSavedRow();
        if (disposed) return;
        if (!isSaved && status === 'loading') status = 'error';
      }
    } else if (result.data) {
      applyServerRow(result.data);
      // Sent since the read above (another tab of the app): not waiting.
      if (isPendingCreate) await readLocal();
      if (disposed) return;
    } else {
      // Queued while the server was asked (a result being saved now): it
      // waits here, and its edits with it.
      if (!isPendingCreate) await readLocal();
      if (disposed) return;
      if (isPendingCreate) {
        await useSavedRow();
        if (disposed) return;
      } else {
        void forgetRow();
        forgetEdits();
        if (!serverRow) status = 'missing';
      }
    }
    emit();
    void flushEdits();
  };

  const subscribeRealtime = () => {
    const filter = `id=eq.${matchId}`;
    const onRow = (payload: { new: unknown }) => {
      if (disposed) return;
      applyServerRow(payload.new as MatchRowRecord);
      emit();
      // The server has the row this device queued (another tab of the app
      // may have sent it): it no longer waits here.
      if (isPendingCreate) void readLocal().then(() => !disposed && emit());
    };
    realtime = supabase
      .channel(`match:${matchId}:${channelSuffix()}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'matches', filter },
        onRow
      )
      // The row may be created after this store starts.
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matches', filter },
        onRow
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'matches', filter },
        (payload) => {
          // DELETE payloads carry only the primary key and filters on them are
          // unreliable — check the id before kicking anyone out.
          if (
            disposed ||
            (payload.old as { id?: unknown } | null)?.id !== matchId
          )
            return;
          deleted = true;
          void forgetRow();
          forgetEdits();
          emit();
        }
      )
      // A suspended tab or OBS source can resume with a dead socket; re-read
      // on every (re)join so the row self-heals.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void refresh();
      });
  };

  const start = () => {
    if (started || disposed) return;
    started = true;
    subscribeRealtime();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      if (disposed || uid === authUid || status === 'loading') return;
      authUid = uid;
      emit();
    });
    unsubscribeAuth = () => data.subscription.unsubscribe();
    unsubscribeOnline =
      connectivity?.subscribe((isOnline) => {
        if (isOnline) void flushEdits();
      }) ?? null;
    void refresh();
  };

  const isOffline = () => !!connectivity && !connectivity.isOnline();

  // The edits that wait, read once: every change to them comes after.
  const editsKey = storageKeys.pendingUpdate(matchId);
  const loadEdits = () => {
    loadingEdits ??= store.get<MatchRowUpdate>(editsKey).then(
      (saved) => {
        if (saved) waiting = saved;
      },
      (error: unknown) =>
        console.warn('[sync] reading the saved edits failed', error)
    );
    return loadingEdits;
  };
  const saveEdits = () =>
    (Object.keys(waiting).length
      ? store.set(editsKey, waiting)
      : store.del(editsKey)
    ).catch((error: unknown) =>
      console.warn('[sync] saving an edit failed', error)
    );
  /** The match is gone: nothing is left to edit. */
  const forgetEdits = () => {
    waiting = {};
    void saveEdits();
  };

  /** update_match: the owner's columns only, checked against the key (or the
   *  signed-in owner) on the server. Resolves with the server's row, or null
   *  when there was no answer (offline, a dropped connection, a fault on the
   *  server) and the same patch can be sent again. Throws when refused. */
  const sendUpdate = async (
    patch: MatchRowUpdate
  ): Promise<MatchRowRecord | null> => {
    // A row still queued here isn't on the server to update yet.
    if (isOffline() || isPendingCreate) return null;
    const { data, error } = await supabase.rpc('update_match', {
      p_match_id: matchId,
      p_patch: patch as Json,
      p_key: writeKey() || undefined,
    });
    if (error) {
      console.warn('[sync] match update failed', error);
      if (!isFinalError(error)) return null;
      throw new MatchUpdateError(error.message ?? 'Match update failed', error);
    }
    // No error but no row: the row is gone. Surface it rather than pretend
    // the edit landed.
    if (!data?.id) throw new MatchUpdateError('Match update was not applied');
    return data;
  };

  /** The server gave no answer: try the waiting edits again after a pause.
   *  Not without a connection, where coming back online sends them. */
  const retryEditsLater = () => {
    if (editRetry || disposed || isOffline()) return;
    editRetry = setTimeout(() => {
      editRetry = null;
      void flushEdits();
    }, SYNC_RETRY_INTERVAL_MS);
  };

  const sendWaiting = async (): Promise<boolean> => {
    await loadEdits();
    // Not a column an edit is on its way for: its answer decides that one.
    const patch = Object.fromEntries(
      Object.entries(waiting).filter(([column]) => !(column in overlay))
    ) as MatchRowUpdate;
    const columns = Object.keys(patch) as (keyof MatchRowUpdate)[];
    if (!columns.length) return Object.keys(waiting).length === 0;
    if (!serverRow || !isOwnerKeyLoaded) return false;
    // The row itself still waits (asked again: it may have gone up since).
    // Its edits follow it; whatever sends it comes back here.
    if (isPendingCreate) await readLocal();
    if (isPendingCreate) return false;
    // Refused (the match deleted, a club role gone): no retry changes that,
    // and the server's row shows again.
    const result = await sendUpdate(patch).catch((error: unknown) => {
      console.warn('[sync] the server refused a saved edit', error);
      return 'refused' as const;
    });
    if (!result) {
      retryEditsLater();
      return false;
    }
    waiting = { ...waiting };
    for (const column of columns) delete waiting[column];
    await saveEdits();
    if (result !== 'refused' && !disposed) applyServerRow(result);
    if (!disposed) emit();
    return Object.keys(waiting).length === 0;
  };

  // One send at a time: a second caller shares the answer.
  const flushEdits = () => {
    flushing ??= sendWaiting().finally(() => {
      flushing = null;
    });
    return flushing;
  };

  /** Optimistically apply `patch`, send those columns, settle the overlay. */
  const write = async (patch: MatchRowUpdate) => {
    const seq = ++writeSeq;
    const columns = Object.keys(patch) as (keyof MatchRowUpdate)[];
    if (!columns.length) return;
    overlay = { ...overlay, ...patch };
    for (const column of columns) overlayOwner.set(column, seq);
    emit();

    /** Take the columns no newer write has claimed since out of the overlay. */
    const settleOverlay = () => {
      const settled = columns.filter((c) => overlayOwner.get(c) === seq);
      if (!settled.length) return settled;
      overlay = { ...overlay };
      for (const column of settled) {
        delete overlay[column];
        overlayOwner.delete(column);
      }
      return settled;
    };

    // A row still waiting on this device isn't on the server to update: the
    // edit joins the row and goes up with it. (Not its end or its rallies'
    // shots: they aren't part of a new row, and are set once it's up.)
    const isPartOfNew = !('ended_at' in patch) && !('rally_shots' in patch);
    if (isPendingCreate && amendQueued && isPartOfNew) {
      const isAmended = await amendQueued(patch).catch((error: unknown) => {
        console.warn('[sync] editing a queued match failed', error);
        return false;
      });
      if (isAmended) {
        settleOverlay();
        if (disposed) return;
        if (serverRow) {
          serverRow = { ...serverRow, ...patch } as MatchRowRecord;
          void saveRow(serverRow);
        }
        emit();
        return;
      }
      // Sent meanwhile: the server has the row, and takes the edit below.
    }

    // After any edits on their way from an earlier time: landing after this
    // one, their older values would win.
    await loadEdits();
    await flushing;

    let row: MatchRowRecord | null;
    try {
      row = await sendUpdate(patch);
    } catch (error: unknown) {
      settleOverlay();
      if (!disposed) emit();
      throw error;
    }
    const settled = settleOverlay();
    // No answer: the edit waits here. A match's end too, so it keeps the
    // time it happened and not the time it was sent.
    const isKept = !row;
    if (isKept || settled.some((column) => column in waiting)) {
      waiting = { ...waiting };
      for (const column of settled) delete waiting[column];
      if (isKept) {
        const kept = settled.map((column) => [column, patch[column]]);
        waiting = { ...waiting, ...Object.fromEntries(kept) };
        retryEditsLater();
      }
      void saveEdits();
    }
    if (row && !disposed) applyServerRow(row);
    if (!disposed) emit();
    // The server answers: whatever else waits can go too.
    if (row) void flushEdits();
  };

  const current = () => state.getSnapshot();

  const updateMeta = (patch: Partial<MatchMeta>) => {
    const update: MatchRowUpdate = {};
    if (patch.isDoubles !== undefined) update.is_doubles = patch.isDoubles;
    if (patch.teamNames) {
      update.team_name_a = blankToNull(patch.teamNames.a);
      update.team_name_b = blankToNull(patch.teamNames.b);
    }
    if (patch.players)
      update.players = { ...current().meta.players, ...patch.players };
    if (patch.eventName !== undefined)
      update.event_name = blankToNull(patch.eventName);
    if (patch.round !== undefined) update.round = blankToNull(patch.round);
    if (patch.category !== undefined)
      update.category = blankToNull(patch.category);
    if (patch.courtLabel !== undefined)
      update.court_label = blankToNull(patch.courtLabel);
    return write(update);
  };

  const updateFormat = (patch: Partial<MatchFormat>) => {
    const update: MatchRowUpdate = {};
    if (patch.preset !== undefined) {
      if (!isPresetId(patch.preset))
        return Promise.reject(
          new RangeError(`Unknown preset ${String(patch.preset)}`)
        );
      update.sport_preset = patch.preset satisfies SportPresetId;
    }
    if (patch.gamesToWin !== undefined) {
      if (!Number.isInteger(patch.gamesToWin) || patch.gamesToWin < 1) {
        return Promise.reject(
          new RangeError(`Invalid gamesToWin ${patch.gamesToWin}`)
        );
      }
      update.config = { gamesToWin: patch.gamesToWin };
    }
    return write(update);
  };

  const updateTheme = (patch: Partial<ThemeChoice>) => {
    const update: MatchRowUpdate = {};
    if (patch.overlay !== undefined) update.overlay_theme_id = patch.overlay;
    return write(update);
  };

  const updateRallyShots = async (patch: RallyShotsPatch) => {
    // Until then there's no telling what's news.
    await loadedPromise;
    const { row, rallyShots } = current();
    const news = Object.entries(patch).filter(
      ([id, shots]) => shots !== (rallyShots[id] ?? null)
    );
    if (!row || news.length === 0) return;
    // This edit takes the place of one the server doesn't have yet.
    const { rally_shots: unsent } = { ...waiting, ...overlay };
    await write({
      rally_shots: {
        ...(unsent as RallyShotsPatch | null | undefined),
        ...Object.fromEntries(news),
      },
    });
  };

  const claimScoring = async () => {
    const { error } = await supabase.rpc('claim_scoring', {
      p_match_id: matchId,
      p_device_id: deviceId,
      // Generated RPC types model the SQL default as optional, not nullable.
      p_token: writeKey() || undefined,
    });
    if (error) {
      console.warn('[sync] claim_scoring failed', error);
      return false;
    }
    // Optimistic; the realtime UPDATE confirms shortly.
    if (serverRow && !disposed) {
      serverRow = { ...serverRow, active_scorer_device_id: deviceId };
      emit();
    }
    return true;
  };

  const scorerKey = async (reset = false) => {
    const { data, error } = await supabase.rpc('scorer_key', {
      p_match_id: matchId,
      p_key: ownerKey ?? undefined,
      p_reset: reset,
    });
    if (error || typeof data !== 'string') {
      console.warn('[sync] scorer_key failed', error);
      throw new MatchUpdateError(
        error?.message ?? 'Could not create a scoring link',
        error
      );
    }
    return data;
  };

  const presentKey = (key: string | null) => {
    if (key === presentedKey || disposed) return;
    presentedKey = key;
    emit();
  };

  return {
    matchId,
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    start,
    whenLoaded: () => loadedPromise,
    refresh,
    updateMeta,
    updateFormat,
    updateTheme,
    updateRallyShots,
    setEnded: (isEnded) =>
      write({ ended_at: isEnded ? new Date(now()).toISOString() : null }),
    claimScoring,
    scorerKey,
    presentKey,
    recheckRole,
    flushEdits,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (roleRetry) clearTimeout(roleRetry);
      if (editRetry) clearTimeout(editRetry);
      unsubscribeOnline?.();
      if (realtime) void supabase.removeChannel(realtime);
      unsubscribeAuth?.();
    },
  };
};
