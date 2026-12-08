// Replay: the score as it stood at a moment — for the post-match render that
// burns the overlay into an uploaded video. Read-only, no subscriptions.

import { type RacquetConfig, type RacquetState, getPreset } from '@sb/engine';
import type { SyncSupabaseClient } from './remote/client';
import { byId, eventFromRow } from './remote/events';
import { storageKeys } from './storage/keys';
import type { KeyValueStore, MatchEvent } from './types';

/** Events visible at `atMs` (absolute ms). The first event is always kept —
 *  the reducer needs its match.start anchor — so a frame before the first
 *  point still renders a sane 0–0. */
export const eventsAt = (
  events: readonly MatchEvent[],
  atMs: number
): MatchEvent[] => events.filter((e, i) => i === 0 || e.ts <= atMs);

/** Engine state at `atMs`, reduced with the match's preset and config. */
export const replayStateAt = (
  events: readonly MatchEvent[],
  preset: string,
  config: RacquetConfig,
  atMs: number
): RacquetState => getPreset(preset).reducer(eventsAt(events, atMs), config);

/**
 * Load a match's event log for replay, straight from Supabase, minus this
 * device's tombstones. An undo whose remote delete never landed (scorer went
 * offline, closed the tab) leaves the row behind; replaying it would burn an
 * undone point into the video. Tombstones are device-local, so this only
 * covers a render on the device that did the undo — reopening /control there
 * is what repairs the row.
 *
 * Sorted by id (ULID), the order the live log replays in: `ts` alone leaves
 * same-millisecond ties to Postgres, and rally scoring follows the winner.
 */
export const loadReplayEvents = async (
  supabase: SyncSupabaseClient,
  store: KeyValueStore,
  matchId: string
): Promise<MatchEvent[]> => {
  const [tombstoned, { data, error }] = await Promise.all([
    // Unreachable storage (Safari Lockdown, blocked origin) degrades to no
    // filtering instead of failing the whole load.
    store
      .get<string[]>(storageKeys.tombstones(matchId))
      .catch((err: unknown) => {
        console.warn('[sync] reading tombstones failed', err);
        return undefined;
      }),
    supabase
      .from('events')
      .select('id, ts, type, payload')
      .eq('match_id', matchId)
      .order('ts', { ascending: true }),
  ]);
  if (error) throw error;
  const deleted = new Set(tombstoned ?? []);
  return (data ?? [])
    .filter((row) => !deleted.has(row.id))
    .map(eventFromRow)
    .sort(byId);
};
