// @sb/themes-react — the broadcast themes (the OBS overlay looks) as React
// components, the big-screen board the watch link shows on a TV, and the
// primitives and pure derivations they share.
//
// Every theme takes the same `ThemeProps`. Themes are absolutely positioned
// against a 1920×1080 frame (overlays; the TV board fills the viewport), and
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
export { ChairTv as TvBoard } from './themes/chair/chair-tv';
export { defaultThemes, getTheme, themes, themesFor } from './registry';
export {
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
