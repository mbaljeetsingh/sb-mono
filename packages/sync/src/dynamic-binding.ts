// Read side of a dynamic overlay URL (/d/{id}): which match is it pointing
// at right now? Backed by `dynamic_urls.current_match_id` plus a realtime
// UPDATE subscription — the operator rebinds on a phone and the OBS browser
// source swaps within a second, no refresh, no shared storage.
//
// Read-only and unauthenticated on purpose: `dynamic_urls` is readable by id
// (OBS is anon); writes are owner-gated elsewhere.

import { createObservable } from './internal/observable';
import { type SyncSupabaseClient, channelSuffix } from './remote/client';
import type { ReadableStore } from './types';

export type DynamicBindingSnapshot = {
  matchId: string | null;
  /** Distinguishes "not answered yet" from "answered: nothing bound", so the
   *  overlay doesn't flash its waiting state on every load. */
  loaded: boolean;
};

export interface DynamicBindingStore extends ReadableStore<DynamicBindingSnapshot> {
  readonly dynamicId: string;
  start(): void;
  refresh(): Promise<void>;
  dispose(): void;
}

export const createDynamicBinding = ({
  dynamicId,
  supabase,
}: {
  dynamicId: string;
  supabase: SyncSupabaseClient;
}): DynamicBindingStore => {
  const state = createObservable<DynamicBindingSnapshot>({
    matchId: null,
    loaded: false,
  });
  let started = false;
  let disposed = false;
  let realtime: ReturnType<SyncSupabaseClient['channel']> | null = null;

  const setBound = (matchId: string | null) => {
    const prev = state.getSnapshot();
    if (prev.loaded && prev.matchId === matchId) return;
    state.set({ matchId, loaded: true });
  };

  const refresh = async () => {
    if (disposed) return;
    const { data, error } = await supabase
      .from('dynamic_urls')
      .select('current_match_id')
      .eq('id', dynamicId)
      .maybeSingle();
    if (disposed) return;
    if (error) {
      console.warn('[sync] fetching dynamic URL failed', error);
      // Answered, if unhelpfully — a consumer gating on loaded must not hang.
      if (!state.getSnapshot().loaded) setBound(null);
      return;
    }
    setBound(data?.current_match_id ?? null);
  };

  return {
    dynamicId,
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    refresh,
    start() {
      if (started || disposed) return;
      started = true;
      realtime = supabase
        .channel(`dynamic-url:${dynamicId}:${channelSuffix()}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'dynamic_urls',
            filter: `id=eq.${dynamicId}`,
          },
          (payload) => {
            if (disposed) return;
            const row = payload.new as { current_match_id?: string | null };
            setBound(row.current_match_id ?? null);
          }
        )
        // OBS can suspend a browser source and resume it with a dead socket:
        // re-read on every (re)join so it self-heals to the current binding.
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') void refresh();
        });
      void refresh();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (realtime) void supabase.removeChannel(realtime);
    },
  };
};
