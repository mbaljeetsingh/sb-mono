import { useMatchRow, useMatchState } from '@sb/sync/react';
import { getTheme, type ThemeProps, type ThemeSurface } from '@sb/themes-react';
import { useMemo } from 'react';
import { themeMetaOf } from './theme-meta';

/**
 * Everything a broadcast surface renders for one match: the theme (`?theme=`
 * override, then the row's choice, then the surface default) and its props.
 * Read-only: never writes events or the row.
 */
export function useBroadcast(
  matchId: string | null,
  surface: ThemeSurface,
  themeOverride?: string
) {
  const { state, config, events, loaded } = useMatchState(matchId);
  const { names, meta, theme, status } = useMatchRow(matchId);
  const props = useMemo<ThemeProps>(
    () => ({
      state,
      config,
      teamNames: names.teamNames,
      players: names.players,
      meta: themeMetaOf(meta),
      events,
    }),
    [state, config, names, meta, events]
  );
  return {
    entry: getTheme(themeOverride || theme[surface], surface),
    props,
    loaded,
    isMissing: status === 'missing',
  };
}
