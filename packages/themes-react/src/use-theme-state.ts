import { useMemo } from 'react';
import { deriveThemeState, type ThemeState } from './theme-state';
import type { ThemeProps } from './types';

/**
 * Memoised `deriveThemeState` — the one hook every theme calls. Recomputes
 * only when one of the props it reads changes identity.
 */
export const useThemeState = ({
  state,
  config,
  teamNames,
  players,
  meta,
}: ThemeProps): ThemeState =>
  useMemo(
    () => deriveThemeState({ state, config, teamNames, players, meta }),
    [state, config, teamNames, players, meta]
  );
