import type { GameScore } from '@sb/engine';
import type { Json } from '@sb/shared';
import {
  type FormatChoice,
  LIST_COLUMNS,
  type PlayerNames,
  type SportId,
  toMatchInsert,
} from '@sb/sync';
import { queryOptions, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { monotonicFactory, ulid } from 'ulid';
import { getDeviceId } from '@/lib/device-id';
import {
  addPlayers,
  cleanPlayerName,
  CLUB_PLAYERS_MAX,
  type ClubPlayer,
  findPlayer,
  readClubPlayers,
} from '@/lib/club-players';
import { readClubSports } from '@/lib/club-sports';
import type { ClubSlot } from '@/lib/club-table';
import { type MatchListRow, toListRow } from './matches';
import { queryKeys } from './query-keys';
import { type Tables, supabase } from './supabase';
import { syncClient } from './sync';

// Clubs (#41): the owner's list of players, the club's matches and the
// typed-in results. Only the owner reads the table (RLS); everyone else
// reads one club by id through get_club, the club link being the key.
// Club matches are ordinary matches the owner owns, with `club_id` set.

export type Club = Omit<Tables<'clubs'>, 'players' | 'sports'> & {
  /** One or more, in setup's order; the first is the default. */
  sports: SportId[];
  players: ClubPlayer[];
};

export type ClubMatch = MatchListRow & {
  /** When it was set up: a live match from before today was left on court. */
  created_at: string;
  players: PlayerNames;
  slots: Partial<Record<ClubSlot, string>>;
};

const CLUB_COLUMNS =
  'id, owner_id, name, sports, players, created_at, updated_at';
/** The newest this many matches make the club page and its tables. */
const CLUB_MATCH_LIMIT = 500;

const toClub = (row: Tables<'clubs'>): Club => ({
  ...row,
  sports: readClubSports(row.sports),
  players: readClubPlayers(row.players),
});

const playersJson = (players: ClubPlayer[]): { [key: string]: Json }[] =>
  players.map((player) => ({ ...player }));

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readSlots = (value: Json | null): Partial<Record<ClubSlot, string>> => {
  if (!isRecord(value)) return {};
  const slots: Partial<Record<ClubSlot, string>> = {};
  for (const slot of ['a1', 'a2', 'b1', 'b2'] as const) {
    const id = value[slot];
    if (typeof id === 'string' && id) slots[slot] = id;
  }
  return slots;
};

const readNames = (value: Json): PlayerNames => {
  const p = isRecord(value) ? value : {};
  return { a1: text(p.a1), a2: text(p.a2), b1: text(p.b1), b2: text(p.b2) };
};

/** The signed-in owner's clubs, most recently changed first. */
export const myClubsQuery = (ownerId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.mine(ownerId),
    queryFn: async (): Promise<Club[]> => {
      const { data, error } = await supabase
        .from('clubs')
        .select(CLUB_COLUMNS)
        .eq('owner_id', ownerId)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return data.map(toClub);
    },
  });

/** The club a match is in, or null: where the match's Back and Home lead. */
export const matchClubQuery = (matchId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.ofMatch(matchId),
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('matches')
        .select('club_id')
        .eq('id', matchId)
        .maybeSingle();
      if (error) throw error;
      return data?.club_id ?? null;
    },
    // A match never changes club.
    staleTime: Number.POSITIVE_INFINITY,
  });

/** One club by id: anyone with the link. Null when there is none. */
export const clubQuery = (clubId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.detail(clubId),
    queryFn: async (): Promise<Club | null> => {
      const { data, error } = await supabase.rpc('get_club', {
        p_club_id: clubId,
      });
      if (error) throw error;
      const row = data[0];
      return row ? toClub(row) : null;
    },
  });

/** The club's matches, newest first, with who played in which slot. */
export const clubMatchesQuery = (clubId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.matches(clubId),
    queryFn: async (): Promise<ClubMatch[]> => {
      const { data, error } = await supabase
        .from('matches')
        .select(`${LIST_COLUMNS}, created_at, players, club_players`)
        .eq('club_id', clubId)
        .order('updated_at', { ascending: false })
        .limit(CLUB_MATCH_LIMIT);
      if (error) throw error;
      return data.map(({ players, club_players, created_at, ...row }) => ({
        ...toListRow(row),
        created_at,
        players: readNames(players),
        slots: readSlots(club_players),
      }));
    },
  });

/** A match added, finished or deleted in the club refreshes its list. */
export function useClubMatchesLive(clubId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`club-matches:${clubId}:${ulid()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `club_id=eq.${clubId}`,
        },
        () =>
          void queryClient.invalidateQueries({
            queryKey: queryKeys.clubs.matches(clubId),
          })
      )
      // Realtime can't filter deletes (the old row carries only its id), so
      // take them all and refresh when one was listed here.
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'matches' },
        (payload) => {
          const id = (payload.old as { id?: unknown }).id;
          const listed = queryClient.getQueryData<ClubMatch[]>(
            queryKeys.clubs.matches(clubId)
          );
          if (listed?.some((match) => match.id === id)) {
            void queryClient.invalidateQueries({
              queryKey: queryKeys.clubs.matches(clubId),
            });
          }
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [clubId, queryClient]);
}

export async function createClub(input: {
  ownerId: string;
  name: string;
  sports: SportId[];
  names: string[];
}): Promise<Club> {
  const { data, error } = await supabase
    .from('clubs')
    .insert({
      id: ulid(),
      owner_id: input.ownerId,
      name: input.name.trim(),
      sports: readClubSports(input.sports),
      players: playersJson(addPlayers([], input.names)),
    })
    .select(CLUB_COLUMNS)
    .single();
  if (error) throw error;
  return toClub(data);
}

export type ClubPatch = Partial<{
  name: string;
  players: ClubPlayer[];
  sports: SportId[];
}>;

/** The club was saved elsewhere since this copy was read. */
export class ClubChangedError extends Error {
  constructor() {
    super('This club was changed on another device. Open it again and retry.');
    this.name = 'ClubChangedError';
  }
}

/**
 * Save changes to the club. The player list is written whole, so pass
 * `basedOn` (the copy the change was made from): a save made elsewhere
 * since then refuses this one (ClubChangedError) instead of losing names.
 */
export async function updateClub(
  clubId: string,
  patch: ClubPatch,
  basedOn?: Pick<Club, 'updated_at'>
) {
  let query = supabase
    .from('clubs')
    .update({
      ...(patch.name !== undefined && { name: patch.name.trim() }),
      ...(patch.players && { players: playersJson(patch.players) }),
      ...(patch.sports && { sports: readClubSports(patch.sports) }),
    })
    .eq('id', clubId);
  if (basedOn) query = query.eq('updated_at', basedOn.updated_at);
  const { data, error } = await query.select(CLUB_COLUMNS);
  if (error) throw error;
  const row = data[0];
  if (row) return toClub(row);
  if (basedOn) throw new ClubChangedError();
  throw new Error('Only the club’s owner can change it');
}

/** The owner's copy of the club as saved now. */
async function fetchOwnClub(clubId: string): Promise<Club> {
  const { data, error } = await supabase
    .from('clubs')
    .select(CLUB_COLUMNS)
    .eq('id', clubId)
    .single();
  if (error) throw error;
  return toClub(data);
}

/** Deletes the club and every match in it. */
export async function deleteClub(clubId: string) {
  const { data, error } = await supabase
    .from('clubs')
    .delete()
    .eq('id', clubId)
    .select('id');
  if (error) throw error;
  if (!data.length) throw new Error('Club not found');
}

/**
 * The club ids of a match's names, adding any name the club doesn't have
 * yet (the owner typed a new one on setup). Returns the slots and the club
 * as saved.
 */
export async function clubSlotsFor(
  club: Club,
  isDoubles: boolean,
  names: PlayerNames
): Promise<{ club: Club; slots: Partial<Record<ClubSlot, string>> }> {
  const inPlay: ClubSlot[] = isDoubles
    ? ['a1', 'a2', 'b1', 'b2']
    : ['a1', 'b1'];
  const wanted = inPlay.flatMap((slot) => {
    const name = cleanPlayerName(names[slot]);
    return name ? [{ slot, name }] : [];
  });
  let saved = club;
  // Another device may add names at the same time: on a clash, start again
  // from the list as saved.
  for (let attempt = 0; ; attempt += 1) {
    const missing = wanted
      .map(({ name }) => name)
      .filter((name) => !findPlayer(saved.players, name));
    if (!missing.length) break;
    try {
      saved = await updateClub(
        club.id,
        { players: addPlayers(saved.players, missing) },
        saved
      );
      break;
    } catch (error: unknown) {
      if (!(error instanceof ClubChangedError) || attempt >= 2) throw error;
      saved = await fetchOwnClub(club.id);
    }
  }
  const slots: Partial<Record<ClubSlot, string>> = {};
  for (const { slot, name } of wanted) {
    const id = findPlayer(saved.players, name)?.id;
    if (!id) {
      throw new Error(
        `${name} can't join the club: it has ${CLUB_PLAYERS_MAX} players.`
      );
    }
    slots[slot] = id;
  }
  return { club: saved, slots };
}

/** Add one name to the club (the owner typed a new one in a name picker);
 *  the club as saved. A name it has already is left as it is. */
export async function addClubPlayer(club: Club, name: string): Promise<Club> {
  const names = { a1: name, a2: '', b1: '', b2: '' };
  return (await clubSlotsFor(club, false, names)).club;
}

/** The club's columns on a match setup creates. */
export const clubColumns = (
  clubId: string,
  slots: Partial<Record<ClubSlot, string>>
) => ({ club_id: clubId, club_players: slots as Json });

/**
 * Save a result typed in after the game: a finished match in the club, its
 * log the opening serve and the final score. The score was checked with
 * `checkTypedResult`. Returns the new match id.
 */
export async function saveTypedResult(input: {
  club: Club;
  ownerId: string;
  /** The sport's format: its preset and match length. */
  format: Pick<FormatChoice, 'preset' | 'bestOf'>;
  isDoubles: boolean;
  names: PlayerNames;
  slots: Partial<Record<ClubSlot, string>>;
  games: GameScore[];
  gamesWon: GameScore;
}): Promise<string> {
  const { club, format, isDoubles, names, games, gamesWon } = input;
  const id = ulid();
  await syncClient.createMatch({
    ...toMatchInsert(
      id,
      {
        preset: format.preset,
        isDoubles,
        bestOf: format.bestOf,
        players: names,
      },
      input.ownerId
    ),
    ...clubColumns(club.id, input.slots),
  });
  // Ids in order: a replay sorts by id, and two ulid()s in one millisecond
  // aren't ordered.
  const nextId = monotonicFactory();
  const now = Date.now();
  const deviceId = getDeviceId();
  const { error: eventsError } = await supabase.from('events').insert([
    {
      id: nextId(now),
      match_id: id,
      device_id: deviceId,
      ts: new Date(now).toISOString(),
      type: 'match.start',
      payload: { serverSide: 'A', serverCourt: 'right', isDoubles },
    },
    {
      id: nextId(now),
      match_id: id,
      device_id: deviceId,
      ts: new Date(now + 1).toISOString(),
      type: 'score.correct',
      payload: { games, gamesWon, reason: 'typed' },
    },
  ]);
  if (eventsError) {
    // A row without its score would count as a match never played.
    await syncClient
      .deleteMatch(id)
      .catch((error: unknown) =>
        console.warn('[clubs] removing the unsaved result failed', error)
      );
    throw eventsError;
  }
  const at = new Date(now + 1).toISOString();
  const { error } = await supabase.rpc('update_match', {
    p_match_id: id,
    p_patch: { started_at: at, ended_at: at },
  });
  if (error) {
    // Without ended_at a result stopped short of a winner reads as still on
    // court; take it back and let the owner save again.
    await syncClient
      .deleteMatch(id)
      .catch((deleteError: unknown) =>
        console.warn('[clubs] removing the unsaved result failed', deleteError)
      );
    throw error;
  }
  return id;
}
