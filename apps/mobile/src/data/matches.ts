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
import type { Database } from '@sb/shared';
import {
  DEFAULT_OVERLAY_THEME,
  DEFAULT_SCOREBOARD_THEME,
  gamesToWinOf,
  type SyncSupabaseClient,
} from '@sb/sync';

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
  | 'team_name_a'
  | 'team_name_b'
  | 'is_doubles'
  | 'created_at'
  | 'ended_at'
  | 'owner_id'
>;

const LIST_COLUMNS =
  'id, sport_preset, team_name_a, team_name_b, is_doubles, created_at, ended_at, owner_id';

/** Rows for the given ids (the matches scored on this device), newest first. */
export const fetchMatches = async (
  supabase: SyncSupabaseClient,
  ids: readonly string[]
): Promise<MatchListRow[]> => {
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .in('id', [...ids])
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};

/** The signed-in account's matches, newest first. */
export const fetchOwnMatches = async (
  supabase: SyncSupabaseClient,
  ownerId: string
): Promise<MatchListRow[]> => {
  const { data, error } = await supabase
    .from('matches')
    .select(LIST_COLUMNS)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
};

/** Both lists as one, newest first, each match once. */
export const mergeMatchLists = (...lists: MatchListRow[][]): MatchListRow[] => {
  const byId = new Map<string, MatchListRow>();
  for (const row of lists.flat()) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
};
