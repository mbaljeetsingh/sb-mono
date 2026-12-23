import type { MatchView } from '@sb/app';
import type { RacquetConfig, SportPresetId } from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { getTheme, type ThemeEntry, type ThemeProps } from '@sb/themes-react';
import { useMemo } from 'react';
import { themeMetaOf } from '@/features/broadcast/theme-meta';
import {
  buildPlayedPoints,
  type PlayedGame,
  playedGames,
  type PlayedPoint,
} from '@/lib/played-points';

/** The match as its video needs it: the score to draw, and the points. */
export type VideoMatch = {
  events: readonly MatchEvent[];
  preset: SportPresetId;
  config: RacquetConfig;
  theme: ThemeEntry;
  themeProps: Omit<ThemeProps, 'state'>;
  points: PlayedPoint[];
  games: PlayedGame[];
};

export function useVideoMatch({ row, match }: MatchView): VideoMatch {
  const { events, config, preset } = match;
  const { format, meta, names, theme } = row;
  return useMemo(() => {
    const points = buildPlayedPoints(events, preset.reducer, config);
    return {
      events,
      preset: format.preset,
      config,
      theme: getTheme(theme.overlay, 'overlay'),
      themeProps: {
        config,
        teamNames: names.teamNames,
        players: names.players,
        // Recorded footage: the LIVE pill would be a lie.
        meta: { ...themeMetaOf(meta), isLive: false },
      },
      points,
      games: playedGames(points),
    };
  }, [
    events,
    preset.reducer,
    config,
    format.preset,
    theme.overlay,
    names,
    meta,
  ]);
}
