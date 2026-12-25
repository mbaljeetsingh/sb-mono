// @sb/engine — public API
//
// State is always computed by replaying events through the appropriate
// sport-family reducer. Each sport-family lives under src/sports/<family>/.

export type { BaseEvent, BaseState, SportFamily } from './core/types';

// Racquet family (badminton, tennis, padel, pickleball, table tennis)
export type {
  GameScore,
  RacquetConfig,
  RacquetEvent,
  RacquetState,
  ScoringMode,
  ServeRule,
  SideId,
  TennisGameTier,
  PointRace,
  Tiebreak,
} from './sports/racquet-shared';

// Scoring-mode helpers the UI layer needs to render a score it did not compute.
// `pointLabel` maps a tennis/padel rally tally onto 0/15/30/40/AD; the
// `format*` pair and `unitNoun` describe a format in the operator's language,
// which has to live here because the config fields mean different things per
// scoring mode (see formatHeadline).
export {
  canLogPartnerSwap,
  formatDetail,
  formatHeadline,
  effectiveConfig,
  gameTierOf,
  isGameUnplayed,
  isMatchTiebreakSet,
  isTiebreakScore,
  mercyWinner,
  pointLabel,
  slotInCourt,
  unitNoun,
} from './sports/racquet-shared';

// Badminton
export {
  badminton15,
  badminton21,
  reduce as reduceBadminton,
  applyUndo as applyBadmintonUndo,
} from './sports/badminton';

// The reducer under sports/badminton implements all three scoring modes —
// rally (points-per-game / win-by / cap / games-to-win / interval), pickleball
// side-out, and the tennis point/game/set tiers — and is reused by every
// racquet preset. Re-exported under a generic name so call sites don't lie.
export {
  reduce as reduceRacquet,
  applyUndo as applyRacquetUndo,
} from './sports/badminton';

// Sport-preset registry — single lookup: sport_preset → { config, reducer, sport, displayName }.
export {
  defaultPresetBySport,
  getPreset,
  legalDoubles,
  padelGolden,
  padelOfficial,
  padelStar,
  pickleballClassic,
  pickleballOfficial,
  pickleballOfficial15,
  pickleballRally,
  presetsForSport,
  sportPresets,
  squashClassic,
  squashPar11,
  tableTennis,
  tableTennis21,
  tennisBasic,
  tennisFast4,
  tennisMatchTiebreak,
  tennisOfficial,
  type RacquetPresetEntry,
  type SportPresetId,
} from './registry';

// Preset copy for setup: the short rail label, and each format's name and
// one-sentence blurb.
export { PRESET_SHORT, presetCopy } from './preset-labels';

// The scorer's read-outs: pure derivations of the reduced match and its log
// that every scoring surface shows the same.
export * from './scorer/control-derive';
export * from './scorer/partner-swaps';
export * from './scorer/rally-sheet';
export * from './scorer/game-sheets';
export * from './scorer/match-description';
export * from './scorer/match-summary';
export * from './scorer/score-correction';
export * from './scorer/scoring-text';
export * from './scorer/team-names';
export * from './scorer/sheet-rules';
export * from './scorer/penalty-cards';
export * from './scorer/match-stats';
export * from './scorer/typed-result';
