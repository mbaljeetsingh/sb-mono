import {
  type RacquetConfig,
  type SportPresetId,
  getPreset,
  sportPresets,
} from '@sb/engine';
import type { Json } from '@sb/shared';
import type { MatchRowRecord, MatchRowUpdate } from '../remote/client';

// Pure mapping from a `matches` row to the slices surfaces consume. Each
// slice keeps its identity while its columns are unchanged, so a theme change
// doesn't re-render a component that only reads names.

export const DEFAULT_PRESET: SportPresetId = 'badminton-21';
export const DEFAULT_OVERLAY_THEME = 'broadcast-classic';

export type TeamNames = { a: string; b: string };
export type PlayerNames = { a1: string; a2: string; b1: string; b2: string };

/** Display metadata, raw as typed (trim/title-case for display with
 *  `displayNames`). Missing text is `''`. */
export type MatchMeta = {
  isDoubles: boolean;
  teamNames: TeamNames;
  players: PlayerNames;
  eventName: string;
  round: string;
  category: string;
  courtLabel: string;
};

/** `preset` ← `sport_preset`, `gamesToWin` ← `config.gamesToWin`. */
export type MatchFormat = { preset: SportPresetId; gamesToWin: number };

/** `overlay_theme_id`, with the baseline theme for a blank. */
export type ThemeChoice = { overlay: string };

/** About how many shots a rally had, by the id of the point it made; one that
 *  wasn't counted is missing. */
export type RallyShots = Readonly<Record<string, number>>;

/** The counts that change; null takes one away. The rest stay: a match can be
 *  in several videos. */
export type RallyShotsPatch = Readonly<Record<string, number | null>>;

export type ActiveScorer = {
  /** `matches.active_scorer_device_id` — stamped by the events trigger or `claim_scoring`. */
  deviceId: string | null;
  at: string | null;
  /**
   * May this device score right now? True when nobody has claimed yet (so the
   * first tap on a fresh match isn't gated — the trigger stamps that device)
   * or when the claim is ours.
   */
  isActive: boolean;
  /** An actual claim by this device, not the unclaimed bootstrap case. */
  isClaimedByMe: boolean;
};

export const isPresetId = (value: unknown): value is SportPresetId =>
  typeof value === 'string' && Object.hasOwn(sportPresets, value);

const text = (value: string | null | undefined) => value ?? '';

const readPlayers = (players: Json | null | undefined): PlayerNames => {
  const p = (
    players && typeof players === 'object' && !Array.isArray(players)
      ? players
      : {}
  ) as Partial<Record<keyof PlayerNames, unknown>>;
  const name = (v: unknown) => (typeof v === 'string' ? v : '');
  return { a1: name(p.a1), a2: name(p.a2), b1: name(p.b1), b2: name(p.b2) };
};

export const metaFromRow = (row: MatchRowRecord): MatchMeta => ({
  isDoubles: row.is_doubles ?? false,
  teamNames: { a: text(row.team_name_a), b: text(row.team_name_b) },
  players: readPlayers(row.players),
  eventName: text(row.event_name),
  round: text(row.round),
  category: text(row.category),
  courtLabel: text(row.court_label),
});

/** Unknown presets and invalid `gamesToWin` keep the previous value, as the
 *  row may carry a preset id this build doesn't know yet. */
export const formatFromRow = (
  row: MatchRowRecord,
  previous: MatchFormat
): MatchFormat => {
  const preset = isPresetId(row.sport_preset)
    ? row.sport_preset
    : previous.preset;
  const cfg = (
    row.config && typeof row.config === 'object' ? row.config : {}
  ) as { gamesToWin?: unknown };
  const gamesToWin =
    typeof cfg.gamesToWin === 'number' && cfg.gamesToWin >= 1
      ? cfg.gamesToWin
      : previous.gamesToWin;
  return { preset, gamesToWin };
};

export const themeFromRow = (row: MatchRowRecord): ThemeChoice => ({
  overlay: row.overlay_theme_id || DEFAULT_OVERLAY_THEME,
});

export const rallyShotsFromRow = ({
  rally_shots: shots,
}: MatchRowRecord): RallyShots => {
  // Missing altogether from a row saved before there were any.
  if (!shots || typeof shots !== 'object' || Array.isArray(shots)) {
    return NO_RALLY_SHOTS;
  }
  return Object.fromEntries(
    Object.entries(shots).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number'
    )
  );
};

/** The row with an edit over it: its columns, but of the rallies' shots only
 *  the counts that change, as update_match takes them. */
export const withEdit = (
  row: MatchRowRecord,
  edit: MatchRowUpdate
): MatchRowRecord => {
  const shown = { ...row, ...edit } as MatchRowRecord;
  if (!edit.rally_shots) return shown;
  const [before, change] = [row, edit].map(
    ({ rally_shots: shots }) => shots as RallyShotsPatch | null
  );
  return { ...shown, rally_shots: { ...before, ...change } };
};

export const scorerFromRow = (
  row: MatchRowRecord | null,
  deviceId: string
): ActiveScorer => {
  const active = row?.active_scorer_device_id ?? null;
  return {
    deviceId: active,
    at: row?.active_scorer_at ?? null,
    isActive: !active || active === deviceId,
    isClaimedByMe: active === deviceId,
  };
};

/**
 * The config the reducer runs with: the preset's rules, the match length, and
 * whether it's doubles (side-out pickleball scores differently in singles).
 * Every surface reduces with this same function over the same row, so they
 * can't disagree about the score.
 */
export const matchConfig = (
  format: MatchFormat,
  isDoubles: boolean
): RacquetConfig => ({
  ...getPreset(format.preset).config,
  gamesToWin: format.gamesToWin,
  doubles: isDoubles,
});

export const DEFAULT_META: MatchMeta = {
  isDoubles: false,
  teamNames: { a: '', b: '' },
  players: { a1: '', a2: '', b1: '', b2: '' },
  eventName: '',
  round: '',
  category: '',
  courtLabel: '',
};
export const DEFAULT_FORMAT: MatchFormat = {
  preset: DEFAULT_PRESET,
  gamesToWin: 1,
};
export const DEFAULT_THEME: ThemeChoice = {
  overlay: DEFAULT_OVERLAY_THEME,
};

export const NO_RALLY_SHOTS: RallyShots = {};

/** Structural equality for the small JSON-ish slices above. */
export const sameShape = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Reuse `previous` when `next` is structurally equal. */
export const keep = <T>(previous: T, next: T): T =>
  sameShape(previous, next) ? previous : next;
