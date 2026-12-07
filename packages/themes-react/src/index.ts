// @sb/themes-react — the broadcast themes (overlay + scoreboard) as React
// components, plus the primitives and pure derivations they share.
//
// Every theme takes the same `ThemeProps`. Themes are absolutely positioned
// against a 1920×1080 frame (overlays) or the full viewport (scoreboards), and
// read the host app's CSS: `--color-team-a/b`, `--color-live`, the `.score`
// numeral class and the `pulse-soft` animation. Overlays paint no page
// background — the host keeps the page transparent for OBS.

export {
  CELL_GAP,
  CELL_RADIUS,
  CELL_TEXT,
  CELL_W,
  type CellSize,
  CODE_W,
  LABEL_OVERRIDE,
  PLATE_H,
  PLATE_W,
  POINTS_TEXT_LG,
  POINTS_W_LG,
} from './cell-metrics';
export { GameCells, type GameCellsProps } from './components/game-cells';
export {
  GamesWonPlate,
  type GamesWonPlateProps,
} from './components/games-won-plate';
export {
  PenaltyCards,
  type PenaltyCardsProps,
} from './components/penalty-cards';
export { ServeMarker, type ServeMarkerProps } from './components/serve-marker';
export { SportIcon, type SportIconProps } from './components/sport-icon';
export { TeamCode, type TeamCodeProps } from './components/team-code';
export { lookFor, looksFor, themeCatalog } from './catalog';
export { defaultThemes, getTheme, themes, themesFor } from './registry';
export {
  bestOfLabel,
  type Cards,
  deriveThemeState,
  endReasonLabel,
  formatLineOf,
  type GameCell,
  gameCellsOf,
  metaLineOf,
  type Player,
  partnersOf,
  playersOf,
  SIDES,
  type SideView,
  type StatusPill,
  showStanding,
  statusPillOf,
  teamCodeOf,
  teamColor,
  type ThemeState,
} from './theme-state';
export type {
  Players,
  SideKey,
  ThemeEntry,
  ThemeManifest,
  ThemeMeta,
  ThemeProps,
  ThemeSurface,
} from './types';
export { useThemeState } from './use-theme-state';
