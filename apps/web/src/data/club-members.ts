import type { SportId } from '@sb/sync';
import { queryOptions } from '@tanstack/react-query';
import { readClubSports } from '@/lib/club-sports';
import { queryKeys } from './query-keys';
import { readable } from './rpc-errors';
import { supabase } from './supabase';

// Club members (#64): a player links their name in a club to their account
// with the club's join link (`/c/{id}?join={key}`). Linking alone gives no
// rights: it shows their profile beside the name and lists the club under
// their clubs. The owner can make a linked player an admin (#67), who starts
// and scores club matches, adds results and names. The tables have no client
// grants; everything goes through the functions in the club migrations.

/** A linked player's role; the owner is the club's owner_id. */
export type ClubRole = 'player' | 'admin';

const readRole = (role: string | null): ClubRole =>
  role === 'admin' ? 'admin' : 'player';

export type ClubLink = {
  playerId: string;
  displayName: string | null;
  avatarUrl: string | null;
  /** Linked to the signed-in account. */
  isMe: boolean;
  /** The start of the account's email (`ra•••@gmail.com`): the club's
   *  owner only, null for everyone else. */
  emailHint: string | null;
  role: ClubRole;
  /** The club's owner's own name. */
  isOwner: boolean;
};

/** A club the signed-in account linked a name in, and doesn't own. */
export type ClubMembership = {
  clubId: string;
  clubName: string;
  sports: SportId[];
  /** The club's id for their name: the `club_players` value. */
  playerId: string;
  playerName: string | null;
  role: ClubRole;
};

/** The club's linked names, for anyone with its link. Keyed by account:
 *  which one is "me" depends on who asks. */
export const clubLinksQuery = (clubId: string, userId: string | null) =>
  queryOptions({
    queryKey: queryKeys.clubs.links(clubId, userId),
    queryFn: async (): Promise<ClubLink[]> => {
      const { data, error } = await supabase.rpc('get_club_members', {
        p_club_id: clubId,
      });
      if (error) throw error;
      return data.map((row) => ({
        playerId: row.player_id,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        isMe: row.is_me,
        emailHint: row.email_hint,
        role: readRole(row.role),
        isOwner: !!row.is_owner,
      }));
    },
  });

async function joinKey(clubId: string, reset: boolean): Promise<string> {
  const { data, error } = await supabase.rpc('club_join_key', {
    p_club_id: clubId,
    p_reset: reset,
  });
  if (error) throw error;
  return data;
}

/** The owner's join key, made on first ask. */
export const clubJoinKeyQuery = (clubId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.joinKey(clubId),
    queryFn: () => joinKey(clubId, false),
  });

/** A new join key: every copy of the old link stops working. */
export const resetClubJoinKey = (clubId: string) => joinKey(clubId, true);

/** Whether a join link still works. */
export const clubJoinCheckQuery = (clubId: string, key: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.joinCheck(clubId, key),
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('check_club_join_key', {
        p_club_id: clubId,
        p_key: key,
      });
      if (error) throw error;
      return data;
    },
  });

/** Add the signed-in account's own name to the club and link it (or bring
 *  back a removed name spelled the same). The key is null for the owner. */
export async function joinClubAsNew(
  clubId: string,
  key: string | null,
  name: string
): Promise<string> {
  const { data, error } = await supabase.rpc('join_club_as_new', {
    p_club_id: clubId,
    p_key: key ?? '',
    p_name: name,
  });
  if (error) throw readable(error);
  return data;
}

/** Link the signed-in account to a name: with the join key, or as the
 *  club's owner (no key). */
export async function joinClub(
  clubId: string,
  key: string | null,
  playerId: string
) {
  const { error } = await supabase.rpc('join_club', {
    p_club_id: clubId,
    p_key: key ?? '',
    p_player_id: playerId,
  });
  if (error) throw readable(error);
}

/** The owner makes a linked player an admin, or a player again. */
export async function setClubRole(
  clubId: string,
  playerId: string,
  role: ClubRole
) {
  const { error } = await supabase.rpc('set_club_role', {
    p_club_id: clubId,
    p_player_id: playerId,
    p_role: role,
  });
  if (error) throw readable(error);
}

/** Free a linked name: the owner, or the player it's linked to. */
export async function unlinkClubPlayer(clubId: string, playerId: string) {
  const { error } = await supabase.rpc('unlink_club_player', {
    p_club_id: clubId,
    p_player_id: playerId,
  });
  if (error) throw readable(error);
}

/** The clubs the signed-in account linked a name in, besides its own. */
export const myMembershipsQuery = (userId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.memberships(userId),
    queryFn: async (): Promise<ClubMembership[]> => {
      const { data, error } = await supabase.rpc('get_my_memberships');
      if (error) throw error;
      return data.map((row) => ({
        clubId: row.club_id,
        clubName: row.club_name,
        sports: readClubSports(row.sports),
        playerId: row.player_id,
        playerName: row.player_name,
        role: readRole(row.role),
      }));
    },
  });
