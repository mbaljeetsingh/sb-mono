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
import { createObservable } from '../internal/observable';
import {
  type MatchRowRecord,
  type MatchRowUpdate,
  type SyncSupabaseClient,
  channelSuffix,
} from '../remote/client';
import type { ReadableStore } from '../types';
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
};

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
  /** Take the active-scorer slot (`claim_scoring`). Token-path callers pass
   *  their write token; the RPC re-checks it and refuses after match end. */
  claimScoring(writeToken?: string | null): Promise<boolean>;
  /** Owner only: mint or rotate `write_token` (rotation revokes every
   *  outstanding co-scorer link at once). Returns the new token. */
  regenerateWriteToken(): Promise<string>;
  dispose(): void;
}

export type MatchRowStoreOptions = {
  matchId: string;
  supabase: SyncSupabaseClient;
  deviceId: string;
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
});

const time = (iso: string | null | undefined) =>
  iso ? Date.parse(iso) : Number.NaN;

const blankToNull = (s: string) => s.trim() || null;

export const createMatchRowStore = ({
  matchId,
  supabase,
  deviceId,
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

  /** Accept a server row unless it's older than the one held. */
  const applyServerRow = (row: MatchRowRecord) => {
    if (row.id !== matchId) return;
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
  };

  const refresh = async () => {
    if (disposed) return;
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
      if (status === 'loading') status = 'error';
    } else if (result.data) {
      applyServerRow(result.data);
    } else if (!serverRow) {
      status = 'missing';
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

    const { data, error } = await supabase
      .from('matches')
      .update(patch)
      .eq('id', matchId)
      .select(MATCH_COLUMNS)
      .maybeSingle();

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
    // No error but no row: RLS filtered the UPDATE (not the owner) or the row
    // is gone. Surface it rather than pretend the edit landed.
    if (!data) throw new MatchUpdateError('Match update was not applied');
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
        return Promise.reject(new RangeError(`Unknown preset ${patch.preset}`));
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
    if (patch.scoreboard !== undefined)
      update.scoreboard_theme_id = patch.scoreboard;
    return write(update);
  };

  const claimScoring = async (writeToken?: string | null) => {
    const { error } = await supabase.rpc('claim_scoring', {
      p_match_id: matchId,
      p_device_id: deviceId,
      // Generated RPC types model the SQL default as optional, not nullable.
      p_token: writeToken ?? undefined,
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

  const regenerateWriteToken = async () => {
    const { data, error } = await supabase.rpc('regenerate_write_token', {
      p_match_id: matchId,
    });
    if (error || typeof data !== 'string') {
      console.warn('[sync] regenerate_write_token failed', error);
      throw new MatchUpdateError(
        error?.message ?? 'Could not create a scoring link',
        error
      );
    }
    if (serverRow && !disposed) {
      serverRow = { ...serverRow, write_token: data };
      emit();
    }
    return data;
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
    regenerateWriteToken,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (realtime) void supabase.removeChannel(realtime);
      unsubscribeAuth?.();
    },
  };
};
