import type { RacquetEvent } from '@sb/engine';
import type { Json } from '@sb/shared';
import {
  type MatchSummary,
  type SummaryInput,
  summarizeMatch,
} from '@/lib/match-summary';
import { supabase } from './supabase';

type EventRow = {
  match_id: string;
  id: string;
  ts: string;
  type: string;
  payload: Json;
};

const isRecord = (value: Json): value is { [key: string]: Json | undefined } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toEvent = (row: EventRow): RacquetEvent =>
  ({
    ...(isRecord(row.payload) ? row.payload : {}),
    id: row.id,
    ts: Date.parse(row.ts),
    type: row.type,
  }) as RacquetEvent;

/**
 * Summaries for a batch of matches: one events fetch for all of them, then a
 * pure engine reduce per match. Fetch-only; callers decide about liveness.
 */
export async function fetchMatchSummaries(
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
  for (const row of data) {
    const list = byMatch.get(row.match_id) ?? [];
    list.push(toEvent(row));
    byMatch.set(row.match_id, list);
  }
  for (const match of matches) {
    summaries.set(match.id, summarizeMatch(match, byMatch.get(match.id) ?? []));
  }
  return summaries;
}

/** `matches.config` is free-form JSON; only `gamesToWin` matters here. */
export function readMatchConfig(config: Json): SummaryInput['config'] {
  if (!isRecord(config)) return null;
  const { gamesToWin } = config;
  return typeof gamesToWin === 'number' ? { gamesToWin } : {};
}
