/**
 * The `matches` rows this app reads and writes directly. Live data for one
 * match (events, the row's meta) goes through @sb/sync instead.
 */
import {
  getPreset,
  joinNames,
  legalDoubles,
  type Players,
  type SportPresetId,
} from '@sb/engine';
import type { Database, Json } from '@sb/shared';
import {
  DEFAULT_OVERLAY_THEME,
  DEFAULT_SCOREBOARD_THEME,
  type FormatChoice,
  formatForSport,
  gamesToWinOf,
  type SyncSupabaseClient,
} from '@sb/sync';

import { sportOf } from '../lib/sports';

type MatchInsert = Database['public']['Tables']['matches']['Insert'];

export type NewMatchInput = {
  preset: SportPresetId;
  isDoubles: boolean;
  /** Best of N games (sets, under tennis scoring); 1 is a single game. */
  bestOf: number;
  players: Players;
  /** The signed-in user, or null for an anonymous match. */
  ownerId: string | null;
};

/** The name fields this match needs: one per side, or two in doubles. */
export const missingNames = (isDoubles: boolean, p: Players): string[] =>
  (isDoubles ? (['a1', 'a2', 'b1', 'b2'] as const) : (['a1', 'b1'] as const))
    .filter((slot) => !p[slot].trim())
    .map(String);

/**
 * The row setup creates, field for field as the web's `toMatchInsert`
 * writes it: the chosen match length, the default themes, joined team names
 * and partner slots only in doubles. Doubles is forced to what the sport
 * allows (padel always, squash never).
 */
export const buildMatchRow = (
  id: string,
  input: NewMatchInput
): MatchInsert => {
  const preset = getPreset(input.preset);
  const isDoubles = legalDoubles(preset.sport, input.isDoubles);
  const p = input.players;
  const partner = (name: string) => (isDoubles ? name.trim() : '');
  const team = (p1: string, p2: string) =>
    (isDoubles ? joinNames(p1, p2) : p1.trim()) || null;
  return {
    id,
    owner_id: input.ownerId,
    sport_family: 'racquet',
    sport_preset: preset.id,
    config: { gamesToWin: gamesToWinOf(input.bestOf) },
    overlay_theme_id: DEFAULT_OVERLAY_THEME,
    scoreboard_theme_id: DEFAULT_SCOREBOARD_THEME,
    is_doubles: isDoubles,
    team_name_a: team(p.a1, p.a2),
    team_name_b: team(p.b1, p.b2),
    players: {
      a1: p.a1.trim(),
      a2: partner(p.a2),
      b1: p.b1.trim(),
      b2: partner(p.b2),
    },
    event_name: null,
    round: null,
    court_label: null,
  };
};

/**
 * Create the match row. Setup is the only writer that creates `matches`
 * rows; the upsert on id makes a retry after a lost response harmless.
 */
export const insertMatch = async (
  supabase: SyncSupabaseClient,
  row: MatchInsert
) => {
  const { error } = await supabase
    .from('matches')
    .upsert(row, { onConflict: 'id' });
  if (error) throw error;
};

export type MatchListRow = Pick<
  Database['public']['Tables']['matches']['Row'],
  | 'id'
  | 'sport_preset'
  | 'config'
  | 'team_name_a'
  | 'team_name_b'
  | 'is_doubles'
  | 'event_name'
  | 'court_label'
  | 'updated_at'
  | 'ended_at'
  | 'owner_id'
>;

const LIST_COLUMNS =
  'id, sport_preset, config, team_name_a, team_name_b, is_doubles, event_name, court_label, updated_at, ended_at, owner_id';

/** Rows for the given ids (the matches scored on this device), most recently
 *  played first. Still unowned only: a co-scorer's match, or one claimed
 *  since, belongs to its account's list. */
export const fetchMatches = async (
  supabase: SyncSupabaseClient,
  ids: readonly string[]
): Promise<MatchListRow[]> => {
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .in('id', [...ids])
    .is('owner_id', null)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};

/** The signed-in account's matches, most recently played first. */
export const fetchOwnMatches = async (
  supabase: SyncSupabaseClient,
  ownerId: string
): Promise<MatchListRow[]> => {
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
};

/** Both lists as one, most recently played first, each match once. */
export const mergeMatchLists = (...lists: MatchListRow[][]): MatchListRow[] => {
  const byId = new Map<string, MatchListRow>();
  for (const row of lists.flat()) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at)
  );
};

/** `matches.config` is free-form JSON; only `gamesToWin` is read. */
export const gamesToWinIn = (config: Json): number | undefined => {
  if (typeof config !== 'object' || config === null || Array.isArray(config))
    return undefined;
  const { gamesToWin } = config;
  return typeof gamesToWin === 'number' && gamesToWin >= 1
    ? gamesToWin
    : undefined;
};

const REMATCH_COLUMNS =
  'sport_preset, config, is_doubles, players, team_name_a, team_name_b';

export type RematchSource = Pick<
  Database['public']['Tables']['matches']['Row'],
  | 'sport_preset'
  | 'config'
  | 'is_doubles'
  | 'players'
  | 'team_name_a'
  | 'team_name_b'
>;

/** The finished match a rematch starts from. */
export const fetchRematchSource = async (
  supabase: SyncSupabaseClient,
  matchId: string
): Promise<RematchSource | null> => {
  const { data, error } = await supabase
    .from('matches')
    .select(REMATCH_COLUMNS)
    .eq('id', matchId)
    .maybeSingle();
  if (error) throw error;
  return data;
};

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const firstName = (joined: string | null) =>
  (joined ?? '').split(/\s*\/\s*/)[0] ?? '';

/** A previous match's format and players, as setup's court (the web's
 *  `rematchValues`, minus the fields setup here doesn't edit). */
export const rematchSetup = (
  row: RematchSource
): { format: FormatChoice; players: Players } => {
  const preset = getPreset(row.sport_preset);
  const sport = sportOf(preset.sport);
  const base = formatForSport(sport, !!row.is_doubles);
  const isDoubles = legalDoubles(sport, !!row.is_doubles);
  const gamesToWin = gamesToWinIn(row.config);
  const stored =
    typeof row.players === 'object' &&
    row.players !== null &&
    !Array.isArray(row.players)
      ? row.players
      : {};
  return {
    format: {
      sport,
      isDoubles,
      preset: preset.id === row.sport_preset ? preset.id : base.preset,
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
          a1: firstName(row.team_name_a) || text(stored.a1),
          a2: '',
          b1: firstName(row.team_name_b) || text(stored.b1),
          b2: '',
        },
  };
};
