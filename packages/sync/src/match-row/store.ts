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
// a slow fetch can't overwrite a newer realtime row.

import type { SportPresetId } from '@sb/engine';
import type { Json } from '@sb/shared';
import { createObservable } from '../internal/observable';
import { readOwnerKey } from '../local-matches';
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
  type MatchFormat,
  type MatchMeta,
  type ThemeChoice,
  formatFromRow,
  isPresetId,
  keep,
  metaFromRow,
  scorerFromRow,
  themeFromRow,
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
   *  key. Null for a signed-in owner without one (direct writes) and viewers. */
  key: string | null;
};

/** What this device may do with the match: 'owner' (signed-in owner or the
 *  owner key) scores, edits and deletes; 'scorer' (the hand-over key) scores
 *  until the match ends; null watches. */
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
   *  trimmed, blanks stored as null. Never writes sport columns. */
  updateMeta(patch: Partial<MatchMeta>): Promise<void>;
  /** `sport_preset` and/or `config` ({ gamesToWin }). */
  updateFormat(patch: Partial<MatchFormat>): Promise<void>;
  updateTheme(patch: Partial<ThemeChoice>): Promise<void>;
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
  now = Date.now,
}: MatchRowStoreOptions): MatchRowStore => {
  const state = createObservable(INITIAL(deviceId));
  let status: MatchRowStatus = 'loading';
  let serverRow: MatchRowRecord | null = null;
  let overlay: MatchRowUpdate = {};
  const overlayOwner = new Map<keyof MatchRowUpdate, number>();
  let writeSeq = 0;
  let authUid: string | null = null;
  let deleted = false;
  // Keys: the owner key is trusted as is (create_match gave it to this
  // device and it can't be revoked); a presented scorer key is asked about.
  let ownerKey: string | null = null;
  let isOwnerKeyLoaded = false;
  let presentedKey: string | null = null;
  let scorerRole: MatchRole | null = null;
  let isScorerChecked = true;
  let roleSeq = 0;

  let started = false;
  let disposed = false;
  let realtime: ReturnType<SyncSupabaseClient['channel']> | null = null;
  let unsubscribeAuth: (() => void) | null = null;
  let markLoaded: () => void = () => {};
  const loadedPromise = new Promise<void>((resolve) => {
    markLoaded = resolve;
  });

  const emit = () => {
    const prev = state.getSnapshot();
    const row = serverRow
      ? ({ ...serverRow, ...overlay } as MatchRowRecord)
      : null;
    const format = row ? formatFromRow(row, prev.format) : prev.format;
    const isSignedInOwner = !!authUid && row?.owner_id === authUid;
    const role: MatchRole | null =
      ownerKey || isSignedInOwner ? 'owner' : scorerRole;
    const next: MatchRowSnapshot = {
      status,
      loaded: status !== 'loading',
      row,
      meta: keep(prev.meta, row ? metaFromRow(row) : DEFAULT_META),
      format: keep(prev.format, format),
      theme: keep(prev.theme, row ? themeFromRow(row) : DEFAULT_THEME),
      scorer: keep(prev.scorer, scorerFromRow(row, deviceId)),
      isEnded: !!row?.ended_at,
      startedAt: row?.started_at ? time(row.started_at) : null,
      authUid,
      deleted,
      role,
      isRoleKnown:
        status !== 'loading' &&
        isOwnerKeyLoaded &&
        (role === 'owner' || isScorerChecked),
      key: ownerKey ?? presentedKey,
    };
    const changed = (Object.keys(next) as (keyof MatchRowSnapshot)[]).some(
      (k) =>
        k === 'row'
          ? JSON.stringify(prev.row) !== JSON.stringify(next.row)
          : prev[k] !== next[k]
    );
    if (changed) state.set(next);
    if (status !== 'loading') markLoaded();
  };

  /** Ask the server what a presented scorer key allows. Offline, assume it
   *  scores: writes are re-checked on the server anyway. */
  const checkPresentedKey = async () => {
    const seq = ++roleSeq;
    if (!presentedKey || ownerKey) {
      scorerRole = null;
      isScorerChecked = true;
      emit();
      return;
    }
    isScorerChecked = false;
    emit();
    const { data, error } = await supabase.rpc('match_role', {
      p_match_id: matchId,
      p_key: presentedKey,
    });
    if (seq !== roleSeq || disposed) return;
    if (error) console.warn('[sync] checking the scorer key failed', error);
    scorerRole = error ? 'scorer' : data === 'scorer' ? 'scorer' : null;
    isScorerChecked = true;
    emit();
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
      void checkPresentedKey();
    const incoming = time(row.updated_at);
    const current = time(serverRow?.updated_at);
    if (
      Number.isFinite(incoming) &&
      Number.isFinite(current) &&
      incoming < current
    )
      return;
    serverRow = row;
    status = 'ready';
    void saveRow(row);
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

  const refresh = async () => {
    if (disposed) return;
    if (status === 'loading' && connectivity && !connectivity.isOnline()) {
      if (await useSavedRow()) emit();
    }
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
    } else {
      void forgetRow();
      if (!serverRow) status = 'missing';
    }
    emit();
  };

  const subscribeRealtime = () => {
    const filter = `id=eq.${matchId}`;
    const onRow = (payload: { new: unknown }) => {
      if (disposed) return;
      applyServerRow(payload.new as MatchRowRecord);
      emit();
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
    void readOwnerKey(store, matchId)
      .catch((error: unknown) => {
        console.warn('[sync] reading the owner key failed', error);
        return null;
      })
      .then((key) => {
        if (disposed) return;
        ownerKey = key;
        isOwnerKeyLoaded = true;
        emit();
      });
    void refresh();
  };

  /** Optimistically apply `patch`, UPDATE those columns, settle the overlay. */
  const write = async (patch: MatchRowUpdate) => {
    const seq = ++writeSeq;
    const columns = Object.keys(patch) as (keyof MatchRowUpdate)[];
    if (!columns.length) return;
    overlay = { ...overlay, ...patch };
    for (const column of columns) overlayOwner.set(column, seq);
    emit();

    // update_match: the owner's columns only, checked against the key (or
    // the signed-in owner) on the server.
    const { data, error } = await supabase.rpc('update_match', {
      p_match_id: matchId,
      p_patch: patch as Json,
      p_key: (ownerKey ?? presentedKey) || undefined,
    });

    // Settle the columns no newer write has claimed since.
    const settled = columns.filter((c) => overlayOwner.get(c) === seq);
    if (settled.length) {
      overlay = { ...overlay };
      for (const column of settled) {
        delete overlay[column];
        overlayOwner.delete(column);
      }
    }
    if (data && !disposed) applyServerRow(data);
    if (!disposed) emit();
    if (error) {
      console.warn('[sync] match update failed', error);
      throw new MatchUpdateError(error.message ?? 'Match update failed', error);
    }
    // No error but no row: the row is gone. Surface it rather than pretend
    // the edit landed.
    if (!data?.id) throw new MatchUpdateError('Match update was not applied');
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

  const claimScoring = async () => {
    const { error } = await supabase.rpc('claim_scoring', {
      p_match_id: matchId,
      p_device_id: deviceId,
      // Generated RPC types model the SQL default as optional, not nullable.
      p_token: (ownerKey ?? presentedKey) || undefined,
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
    void checkPresentedKey();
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
    setEnded: (isEnded) =>
      write({ ended_at: isEnded ? new Date(now()).toISOString() : null }),
    claimScoring,
    scorerKey,
    presentKey,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (realtime) void supabase.removeChannel(realtime);
      unsubscribeAuth?.();
    },
  };
};
