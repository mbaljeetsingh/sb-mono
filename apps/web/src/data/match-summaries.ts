import type { MatchSummary, SummaryInput } from '@sb/engine';
import type { Json } from '@sb/shared';
import { fetchMatchSummaries as fetchSummaries } from '@sb/sync';
import { supabase } from './supabase';

const isRecord = (value: Json): value is { [key: string]: Json | undefined } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Summaries for a batch of matches; the fetch is @sb/sync's, shared with
 *  the native app. */
export const fetchMatchSummaries = (
  matches: readonly SummaryInput[]
): Promise<Map<string, MatchSummary>> => fetchSummaries(supabase, matches);
/** `matches.config` is free-form JSON; only `gamesToWin` matters here. */
export function readMatchConfig(config: Json): SummaryInput['config'] {
  if (!isRecord(config)) return null;
  const { gamesToWin } = config;
  return typeof gamesToWin === 'number' ? { gamesToWin } : {};
}
