import type { MatchSummary } from '@sb/engine';
import { fetchMatchSummaries } from '@sb/sync';
import { useSyncClient } from '@sb/sync/react';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  fetchMatches,
  fetchOwnMatches,
  gamesToWinIn,
  type MatchListRow,
  mergeMatchLists,
} from '@/data/matches';
import { supabase } from '@/data/supabase';
import { useAuth } from '@/lib/auth';

type ListState = {
  rows: MatchListRow[];
  summaries: Map<string, MatchSummary>;
  error: unknown;
};

/**
 * The history list: the matches scored on this device and, when signed in,
 * the account's, each once, most recently played first, with their status
 * and scoreline. Reloads on sign-in or out, on pull, and on coming back to
 * the screen (a match deleted from its sheet drops out).
 */
export function useMatchList() {
  const client = useSyncClient();
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const [list, setList] = useState<ListState | null>(null);
  const [reload, setReload] = useState(0);
  const [isRefreshing, setRefreshing] = useState(false);
  const hasFocused = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (hasFocused.current) setReload((n) => n + 1);
      hasFocused.current = true;
    }, [])
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: `reload` is the refetch trigger.
  useEffect(() => {
    if (status !== 'ready') return;
    let isCurrent = true;
    const load = async (): Promise<ListState> => {
      const ids = await client.listScoredMatchIds();
      const rows = mergeMatchLists(
        await fetchMatches(supabase, ids),
        userId ? await fetchOwnMatches(supabase, userId) : []
      );
      const summaries = await fetchMatchSummaries(
        supabase,
        rows.map((row) => ({
          id: row.id,
          sport_preset: row.sport_preset,
          config: { gamesToWin: gamesToWinIn(row.config) },
          is_doubles: row.is_doubles,
          ended_at: row.ended_at,
        }))
      );
      return { rows, summaries, error: null };
    };
    load()
      .catch((error: unknown): ListState => {
        console.warn('[history] load', error);
        return { rows: [], summaries: new Map(), error };
      })
      .then((next) => {
        if (!isCurrent) return;
        setList(next);
        setRefreshing(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [client, status, userId, reload]);

  return {
    isSignedIn: userId !== null,
    isLoading: list === null,
    rows: list?.rows ?? [],
    summaries: list?.summaries ?? new Map<string, MatchSummary>(),
    error: list?.error ?? null,
    isRefreshing,
    refresh: () => {
      setRefreshing(true);
      setReload((n) => n + 1);
    },
  };
}
