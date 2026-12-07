import { getPreset, type RacquetConfig, type SportPresetId } from '@sb/engine';
import { type MatchEvent, matchConfig } from '@sb/sync';
import { useMatchRow, useSyncClient } from '@sb/sync/react';
import { getTheme, type ThemeEntry, type ThemeProps } from '@sb/themes-react';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { queryKeys } from '@/data/query-keys';
import { buildHighlightClips, type HighlightClip } from '@/lib/highlight-clips';
import { firstPointPerGame, matchWindow } from '@/lib/render-sync';

/** Everything the render page derives from the match: the replay log, the
 *  rules it reduces with, and how the overlay is drawn. */
export type ReplayMatch = {
  events: MatchEvent[];
  preset: SportPresetId;
  config: RacquetConfig;
  theme: ThemeEntry;
  themeProps: Omit<ThemeProps, 'state'>;
  clips: HighlightClip[];
  firstPoints: (MatchEvent | null)[];
  window: { startMs: number; endMs: number } | null;
};

export type ReplayMatchResult =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'missing' }
  | { status: 'ready'; match: ReplayMatch };

export function useReplayMatch(matchId: string): ReplayMatchResult {
  const client = useSyncClient();
  const row = useMatchRow(matchId);
  // One-shot: a refetch mid-sync would re-derive every clip and thumbnail.
  const replay = useQuery({
    queryKey: queryKeys.render.replayEvents(matchId),
    queryFn: () => client.loadReplayEvents(matchId),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
  const { format, meta, names, theme: themeChoice } = row;

  const match = useMemo((): ReplayMatch | null => {
    if (!replay.data || !row.loaded) return null;
    const events = replay.data;
    const config = matchConfig(format, meta.isDoubles);
    return {
      events,
      preset: format.preset,
      config,
      theme: getTheme(themeChoice.overlay, 'overlay'),
      themeProps: {
        config,
        teamNames: names.teamNames,
        players: names.players,
        // Recorded footage: the LIVE pill would be a lie.
        meta: {
          sportLabel: meta.eventName.trim().toUpperCase() || undefined,
          courtLabel: meta.courtLabel.trim() || null,
          round: meta.round.trim() || null,
          category: meta.category.trim() || null,
          isLive: false,
        },
      },
      clips: buildHighlightClips(
        events,
        getPreset(format.preset).reducer,
        config
      ),
      firstPoints: firstPointPerGame(events),
      window: matchWindow(events),
    };
  }, [replay.data, row.loaded, format, meta, names, themeChoice.overlay]);

  if (replay.isError) return { status: 'error', error: replay.error };
  if (row.loaded && (row.deleted || !row.row)) return { status: 'missing' };
  return match ? { status: 'ready', match } : { status: 'loading' };
}
