import {
  type MatchSummary,
  type RacquetEvent,
  type SummaryInput,
  summarizeMatch,
} from '@sb/engine';
import type { SyncSupabaseClient } from './remote/client';
import { eventFromRow } from './remote/events';

/** Matches per request, keeping the URL short. */
const IDS_PER_REQUEST = 20;
/** The API returns at most this many rows per request (max_rows). */
const ROWS_PER_PAGE = 1000;

/** Every event of these matches, a page at a time: a long match has
 *  hundreds, and the API cuts a response at ROWS_PER_PAGE. */
async function fetchEvents(supabase: SyncSupabaseClient, matchIds: string[]) {
  const rows = [];
  for (let from = 0; ; from += ROWS_PER_PAGE) {
    const { data, error } = await supabase
      .from('events')
      .select('match_id, id, ts, type, payload')
      .in('match_id', matchIds)
      .order('match_id')
      .order('id')
      .range(from, from + ROWS_PER_PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < ROWS_PER_PAGE) return rows;
  }
}

/**
 * Status and scoreline for a batch of matches (the history lists, a
 * club's page): their events, fetched in pages, then a pure engine reduce
 * per match.
 * Fetch-only; callers decide about liveness.
 */
export async function fetchMatchSummaries(
  supabase: SyncSupabaseClient,
  matches: readonly SummaryInput[]
): Promise<Map<string, MatchSummary>> {
  const summaries = new Map<string, MatchSummary>();
  if (!matches.length) return summaries;

  const ids = matches.map((match) => match.id);
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
    chunks.push(ids.slice(i, i + IDS_PER_REQUEST));
  }
  const rows = (
    await Promise.all(chunks.map((chunk) => fetchEvents(supabase, chunk)))
  ).flat();

  const byMatch = new Map<string, RacquetEvent[]>();
  for (const row of rows) {
    const list = byMatch.get(row.match_id) ?? [];
    list.push(eventFromRow(row) as RacquetEvent);
    byMatch.set(row.match_id, list);
  }
  for (const match of matches) {
    summaries.set(match.id, summarizeMatch(match, byMatch.get(match.id) ?? []));
  }
  return summaries;
}
