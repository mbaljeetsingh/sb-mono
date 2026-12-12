import type { Json } from '@sb/shared';
import type { MatchEvent } from '../types';
import {
  type EventRowRecord,
  type RemoteError,
  type SyncSupabaseClient,
  isTerminalError,
} from './client';

// All reads and writes of the `events` table. The DB stores `type` and
// `payload` split and `ts` as timestamptz; the engine works in ms.

type EventRowFields = Pick<EventRowRecord, 'id' | 'ts' | 'type' | 'payload'>;

export const eventFromRow = (row: EventRowFields): MatchEvent =>
  ({
    ...((row.payload ?? {}) as Record<string, unknown>),
    id: row.id,
    ts: Date.parse(row.ts),
    type: row.type,
  }) as MatchEvent;

const splitEvent = (event: MatchEvent) => {
  const { id, ts, type, ...payload } = event as MatchEvent &
    Record<string, unknown>;
  return {
    id,
    ts: new Date(ts).toISOString(),
    type,
    payload: payload as { [key: string]: Json },
  };
};

export const byId = (a: MatchEvent, b: MatchEvent): number =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** The match's remote events, or `null` when the fetch failed — callers must
 *  not mistake "couldn't ask" for "there are none". */
export const fetchEvents = async (
  supabase: SyncSupabaseClient,
  matchId: string
): Promise<MatchEvent[] | null> => {
  const { data, error } = await supabase
    .from('events')
    .select('id, ts, type, payload')
    .eq('match_id', matchId)
    .order('ts', { ascending: true });
  if (error) {
    console.warn('[sync] fetching events failed', error);
    return null;
  }
  return (data ?? []).map(eventFromRow);
};

/** `refused`: the server said this device may not write here (42501);
 *  `terminal`: any other answer that a retry can't change. */
export type PushResult = 'ok' | 'retryable' | 'terminal' | 'refused';

const outcome = (error: RemoteError | null, what: string): PushResult => {
  if (!error) return 'ok';
  console.warn(`[sync] ${what} failed`, error);
  if (error.code === '42501') return 'refused';
  return isTerminalError(error) ? 'terminal' : 'retryable';
};

/**
 * Push one event. Idempotent on the event id, so retries are always safe:
 * the direct path upserts with `ignoreDuplicates`, the token RPC does
 * `on conflict (id) do nothing`. With a write token, even '' (a key-holder,
 * or anyone but the owner on a club match, whom the server knows by
 * account), the write goes through the SECURITY DEFINER RPC; a signed-in
 * owner (null) uses the RLS-gated table.
 */
export const pushEvent = async (
  supabase: SyncSupabaseClient,
  params: {
    matchId: string;
    deviceId: string;
    writeToken: string | null;
    event: MatchEvent;
  }
): Promise<PushResult> => {
  const { matchId, deviceId, writeToken, event } = params;
  const { id, ts, type, payload } = splitEvent(event);
  if (writeToken !== null) {
    const { error } = await supabase.rpc('append_event_with_token', {
      p_match_id: matchId,
      p_token: writeToken,
      p_event_id: id,
      p_device_id: deviceId,
      p_ts: ts,
      p_type: type,
      p_payload: payload,
    });
    return outcome(error, 'append_event_with_token');
  }
  const { error } = await supabase
    .from('events')
    .upsert(
      { id, match_id: matchId, device_id: deviceId, ts, type, payload },
      { onConflict: 'id', ignoreDuplicates: true }
    );
  return outcome(error, 'event upsert');
};

/**
 * Delete events remotely. Best effort: the caller keeps the ids tombstoned
 * and re-issues the delete until a fetch confirms they're gone. Resolves the
 * ids actually deleted (all requested ids on the RPC path, which doesn't say),
 * or `null` on failure. An RLS-filtered direct delete deletes nothing.
 */
export const deleteEvents = async (
  supabase: SyncSupabaseClient,
  params: { matchId: string; writeToken: string | null; ids: string[] }
): Promise<string[] | null> => {
  const { matchId, writeToken, ids } = params;
  if (!ids.length) return [];
  if (writeToken !== null) {
    const { error } = await supabase.rpc('delete_events_with_token', {
      p_match_id: matchId,
      p_token: writeToken,
      p_event_ids: ids,
    });
    if (error) console.warn('[sync] event delete failed', error);
    return error ? null : ids;
  }
  const { data, error } = await supabase
    .from('events')
    .delete()
    .in('id', ids)
    .select('id');
  if (error) console.warn('[sync] event delete failed', error);
  return error ? null : (data ?? []).map((row) => row.id);
};

const ID_CHUNK = 500;

/** Which of `ids` still exist for the match, or `null` if the fetch failed. */
export const fetchExistingIds = async (
  supabase: SyncSupabaseClient,
  matchId: string,
  ids: readonly string[]
): Promise<Set<string> | null> => {
  const present = new Set<string>();
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await supabase
      .from('events')
      .select('id')
      .eq('match_id', matchId)
      .in('id', ids.slice(i, i + ID_CHUNK));
    if (error) {
      console.warn('[sync] verifying deleted events failed', error);
      return null;
    }
    for (const row of data ?? []) present.add(row.id);
  }
  return present;
};
