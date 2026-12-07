import {
  type MatchSummary,
  type RacquetEvent,
  type SummaryInput,
  summarizeMatch,
} from '@sb/engine';
import type { SyncSupabaseClient } from './remote/client';
import { eventFromRow } from './remote/events';

/**
 * Status and scoreline for a batch of matches (the history lists): one
 * events fetch for all of them, then a pure engine reduce per match.
 * Fetch-only; callers decide about liveness.
 */
export async function fetchMatchSummaries(
  supabase: SyncSupabaseClient,
  matches: readonly SummaryInput[]
): Promise<Map<string, MatchSummary>> {
  const summaries = new Map<string, MatchSummary>();
  if (!matches.length) return summaries;

  const { data, error } = await supabase
    .from('events')
    .select('match_id, id, ts, type, payload')
    .in(
      'match_id',
      matches.map((match) => match.id)
    );
  if (error) throw error;

  const byMatch = new Map<string, RacquetEvent[]>();
  for (const row of data ?? []) {
    const list = byMatch.get(row.match_id) ?? [];
    list.push(eventFromRow(row) as RacquetEvent);
    byMatch.set(row.match_id, list);
  }
  for (const match of matches) {
    summaries.set(match.id, summarizeMatch(match, byMatch.get(match.id) ?? []));
  }
  return summaries;
}
