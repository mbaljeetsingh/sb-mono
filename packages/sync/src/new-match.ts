import { getPreset, joinNames, legalDoubles } from '@sb/engine';
import type { Database, Json } from '@sb/shared';
import { type FormatChoice, formatForSport, gamesToWinOf } from './last-format';
import {
  DEFAULT_OVERLAY_THEME,
  isPresetId,
  type PlayerNames,
} from './match-row/derive';
import { namesInPlay } from './recent-players';
import type { MatchRowInsert, SyncSupabaseClient } from './remote/client';
import { sportIdFromPreset } from './sports';

// Setup's half of a match: which names it needs, the `matches` row it
// creates, and how a finished match seeds a rematch. Only setup creates
// rows.

export type Slot = keyof PlayerNames;

export const NO_PLAYERS: PlayerNames = { a1: '', a2: '', b1: '', b2: '' };

/** The name fields of the mode in play: one per side, two in doubles. */
export const slotsFor = (isDoubles: boolean): Slot[] =>
  isDoubles ? ['a1', 'a2', 'b1', 'b2'] : ['a1', 'b1'];

/** The empty name fields of the mode in play. Every visible name is required. */
export const missingSlots = (v: {
  isDoubles: boolean;
  players: PlayerNames;
}): Slot[] => slotsFor(v.isDoubles).filter((slot) => !v.players[slot].trim());

/** The names this match actually has: partner fields count only in doubles. */
export const enteredNames = ({
  isDoubles,
  players: p,
}: {
  isDoubles: boolean;
  players: PlayerNames;
}): string[] => namesInPlay(isDoubles, [p.a1, p.a2, p.b1, p.b2], [p.a1, p.b1]);

/** The optional details a match carries besides format and names. */
export type MatchDetails = {
  eventName: string;
  round: string;
  courtLabel: string;
  overlayTheme: string;
};

export const NO_DETAILS: MatchDetails = {
  eventName: '',
  round: '',
  courtLabel: '',
  overlayTheme: DEFAULT_OVERLAY_THEME,
};

export type NewMatchInput = Pick<
  FormatChoice,
  'preset' | 'isDoubles' | 'bestOf'
> &
  Partial<MatchDetails> & { players: PlayerNames };

const orNull = (s: string | undefined) => s?.trim() || null;

/**
 * The `matches` row setup creates. `team_name_*` and `players` encode the
 * same order (themes split the joined name when `players` is absent),
 * hidden partner fields never reach a singles row, and doubles is forced to
 * what the sport allows (padel always, squash never).
 */
export function toMatchInsert(
  id: string,
  input: NewMatchInput,
  ownerId: string | null
): MatchRowInsert {
  const preset = getPreset(input.preset);
  const isDoubles = legalDoubles(preset.sport, input.isDoubles);
  const p = input.players;
  const partner = (name: string) => (isDoubles ? name.trim() : '');
  const team = (p1: string, p2: string) =>
    (isDoubles ? joinNames(p1, p2) : p1.trim()) || null;
  return {
    id,
    owner_id: ownerId,
    sport_family: 'racquet',
    sport_preset: preset.id,
    config: { gamesToWin: gamesToWinOf(input.bestOf) },
    overlay_theme_id: input.overlayTheme || DEFAULT_OVERLAY_THEME,
    is_doubles: isDoubles,
    team_name_a: team(p.a1, p.a2),
    team_name_b: team(p.b1, p.b2),
    players: {
      a1: p.a1.trim(),
      a2: partner(p.a2),
      b1: p.b1.trim(),
      b2: partner(p.b2),
    },
    event_name: orNull(input.eventName),
    round: orNull(input.round),
    court_label: orNull(input.courtLabel),
  };
}

const isRecord = (
  value: Json | null | undefined
): value is {
  [key: string]: Json | undefined;
} => typeof value === 'object' && value !== null && !Array.isArray(value);

/** `matches.config` is free-form JSON; only a whole `gamesToWin` ≥ 1 counts. */
export const readGamesToWin = (
  config: Json | null | undefined
): number | undefined => {
  if (!isRecord(config)) return undefined;
  const { gamesToWin } = config;
  return typeof gamesToWin === 'number' &&
    Number.isInteger(gamesToWin) &&
    gamesToWin >= 1
    ? gamesToWin
    : undefined;
};

/** `matches.config` as the engine's summary reads it: null when it isn't an
 *  object, and an unusable `gamesToWin` dropped (the preset's applies). */
export const summaryConfig = (
  config: Json | null | undefined
): { gamesToWin?: number } | null => {
  if (!isRecord(config)) return null;
  const gamesToWin = readGamesToWin(config);
  return gamesToWin === undefined ? {} : { gamesToWin };
};

export const REMATCH_COLUMNS =
  'sport_preset, config, is_doubles, players, team_name_a, team_name_b, overlay_theme_id, event_name, round, court_label, club_id, club_players';

export type RematchSource = Pick<
  Database['public']['Tables']['matches']['Row'],
  | 'sport_preset'
  | 'config'
  | 'is_doubles'
  | 'players'
  | 'team_name_a'
  | 'team_name_b'
  | 'overlay_theme_id'
  | 'event_name'
  | 'round'
  | 'court_label'
  | 'club_id'
  | 'club_players'
>;

/** The match a rematch starts from (`?rematch=`). */
export async function fetchRematchSource(
  supabase: SyncSupabaseClient,
  matchId: string
): Promise<RematchSource | null> {
  const { data, error } = await supabase
    .from('matches')
    .select(REMATCH_COLUMNS)
    .eq('id', matchId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type RematchSetup = {
  format: FormatChoice;
  players: PlayerNames;
  details: MatchDetails;
};

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const firstName = (joined: string | null) =>
  (joined ?? '').split(/\s*\/\s*/)[0] ?? '';

/** A previous match's format, names, theme and details, ready for setup. */
export function rematchSetup(row: RematchSource): RematchSetup {
  const preset = isPresetId(row.sport_preset) ? row.sport_preset : null;
  const sport = sportIdFromPreset(preset);
  const base = formatForSport(sport, !!row.is_doubles);
  const gamesToWin = readGamesToWin(row.config);
  const stored = isRecord(row.players) ? row.players : {};
  const isDoubles = legalDoubles(sport, !!row.is_doubles);
  return {
    format: {
      sport,
      isDoubles,
      preset:
        preset && getPreset(preset).sport === sport ? preset : base.preset,
      bestOf: gamesToWin ? gamesToWin * 2 - 1 : base.bestOf,
    },
    players: isDoubles
      ? {
          a1: text(stored.a1),
          a2: text(stored.a2),
          b1: text(stored.b1),
          b2: text(stored.b2),
        }
      : {
          ...NO_PLAYERS,
          a1: firstName(row.team_name_a) || text(stored.a1),
          b1: firstName(row.team_name_b) || text(stored.b1),
        },
    details: {
      eventName: row.event_name ?? '',
      round: row.round ?? '',
      courtLabel: row.court_label ?? '',
      overlayTheme: row.overlay_theme_id || DEFAULT_OVERLAY_THEME,
    },
  };
}
