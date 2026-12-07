/**
 * The `matches` rows this app reads and writes directly. Live data for one
 * match (events, the row's meta) goes through @sb/sync instead.
 */
import { type SportPresetId, getPreset } from '@sb/engine';
import type { Database } from '@sb/shared';
import {
  DEFAULT_OVERLAY_THEME,
  DEFAULT_SCOREBOARD_THEME,
  type SyncSupabaseClient,
} from '@sb/sync';

import { legalDoubles, type SportId } from '../lib/sports';

type MatchInsert = Database['public']['Tables']['matches']['Insert'];

export type TeamInput = { p1: string; p2: string };

export type NewMatchInput = {
  preset: SportPresetId;
  isDoubles: boolean;
  teamA: TeamInput;
  teamB: TeamInput;
  /** The signed-in user, or null for an anonymous match. */
  ownerId: string | null;
};

/** "Alice / Bob", the joined form apps/app writes (lib/partner-swap.ts). */
export const joinNames = (p1: string, p2: string) =>
  [p1, p2]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' / ');

/** Names required: one per side in singles, two per side in doubles. */
export const canCreateMatch = (input: Omit<NewMatchInput, 'ownerId'>) => {
  const filled = (s: string) => s.trim().length > 0;
  if (!filled(input.teamA.p1) || !filled(input.teamB.p1)) return false;
  if (input.isDoubles && (!filled(input.teamA.p2) || !filled(input.teamB.p2)))
    return false;
  return true;
};

/**
 * The row /new creates, field for field as apps/app/pages/new.vue writes it:
 * the preset's natural match length, the default themes, joined team names,
 * and partner slots only in doubles. Doubles is forced to what the sport
 * allows (padel always, squash never).
 */
export const buildMatchRow = (
  id: string,
  input: NewMatchInput
): MatchInsert => {
  const preset = getPreset(input.preset);
  const isDoubles = legalDoubles(preset.sport as SportId, input.isDoubles);
  const teamName = (t: TeamInput) =>
    (isDoubles ? joinNames(t.p1, t.p2) : t.p1.trim()) || null;
  return {
    id,
    owner_id: input.ownerId,
    sport_family: 'racquet',
    sport_preset: preset.id,
    config: { gamesToWin: preset.config.gamesToWin },
    overlay_theme_id: DEFAULT_OVERLAY_THEME,
    scoreboard_theme_id: DEFAULT_SCOREBOARD_THEME,
    is_doubles: isDoubles,
    team_name_a: teamName(input.teamA),
    team_name_b: teamName(input.teamB),
    players: {
      a1: input.teamA.p1.trim(),
      a2: isDoubles ? input.teamA.p2.trim() : '',
      b1: input.teamB.p1.trim(),
      b2: isDoubles ? input.teamB.p2.trim() : '',
    },
    event_name: null,
    round: null,
    court_label: null,
  };
};

/**
 * Create the match row. /new is the only writer that creates `matches` rows;
 * the upsert on id makes a retry after a lost response harmless. Throws the
 * PostgREST error so the form can stay put and let the operator retry.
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
>;

/** Rows for the given ids (the matches scored on this device), newest first. */
export const fetchMatches = async (
  supabase: SyncSupabaseClient,
  ids: readonly string[]
): Promise<MatchListRow[]> => {
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from('matches')
    .select(
      'id, sport_preset, team_name_a, team_name_b, is_doubles, created_at, ended_at'
    )
    .in('id', [...ids])
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};
