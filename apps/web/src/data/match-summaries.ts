import type { MatchSummary, SummaryInput } from '@sb/engine';
import { fetchMatchSummaries as fetchSummaries } from '@sb/sync';
import { supabase } from './supabase';

export { summaryConfig as readMatchConfig } from '@sb/sync';

/** Summaries for a batch of matches; the fetch is @sb/sync's, shared with
 *  the native app. */
export const fetchMatchSummaries = (
  matches: readonly SummaryInput[]
): Promise<Map<string, MatchSummary>> => fetchSummaries(supabase, matches);
