import { fetchRematchSource } from '@sb/sync';
import { queryOptions } from '@tanstack/react-query';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';

// Setup creates `matches` rows (through @sb/sync's createMatch, which keeps
// the owner key); every other surface edits through @sb/sync.

/** The settings of a match to replay as a new one (`/?rematch=`). */
export const rematchSourceQuery = (matchId: string) =>
  queryOptions({
    queryKey: queryKeys.newMatch.rematch(matchId),
    queryFn: () => fetchRematchSource(supabase, matchId),
    // Seeds the form once; a refetch must not reset what's been typed since.
    staleTime: Number.POSITIVE_INFINITY,
  });
