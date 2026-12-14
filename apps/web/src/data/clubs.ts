import { type GameScore, type MatchSummary, summarizeMatch } from '@sb/engine';
import type { Json } from '@sb/shared';
import {
  type CreateOutcome,
  type FormatChoice,
  LIST_COLUMNS,
  type PlayerNames,
  REMATCH_COLUMNS,
  type RematchSource,
  type SportId,
  toMatchInsert,
} from '@sb/sync';
import { queryOptions, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { decodeTime, monotonicFactory, ulid } from 'ulid';
import { getDeviceId } from '@/lib/device-id';
import {
  addPlayers,
  cleanPlayerName,
  CLUB_PLAYERS_MAX,
  type ClubPlayer,
  findPlayer,
  latestPlayed,
  readClubPlayers,
  readSlots,
} from '@/lib/club-players';
import { readClubSports } from '@/lib/club-sports';
import type { ClubSlot } from '@/lib/club-table';
import { type MatchListRow, toListRow } from './matches';
import { queryKeys } from './query-keys';
import { RaisedError, readable } from './rpc-errors';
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
  /** When it was set up: a live match set up over 12 hours ago was left on
   *  court. */
  created_at: string;
  players: PlayerNames;
  slots: Partial<Record<ClubSlot, string>>;
  /** Saved on this device only: the server doesn't have it yet. */
  isOnDevice?: true;
};

const CLUB_COLUMNS =
  'id, owner_id, name, sports, players, created_at, updated_at';
/** The API returns at most this many rows per request (max_rows). */
const ROWS_PER_PAGE = 1000;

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

/** The clubs the signed-in account can start matches in: its own and the
 *  ones it is an admin of, most recently changed first. */
export const clubsIRunQuery = (userId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.run(userId),
    queryFn: async (): Promise<Club[]> => {
      const { data, error } = await supabase.rpc('get_clubs_i_run');
      if (error) throw error;
      return data.map(toClub);
    },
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
      // Every match, a page at a time: All time counts them all.
      const rows = [];
      for (let from = 0; ; from += ROWS_PER_PAGE) {
        const { data, error } = await supabase
          .from('matches')
          .select(`${LIST_COLUMNS}, created_at, players, club_players`)
          .eq('club_id', clubId)
          .order('updated_at', { ascending: false })
          .order('id')
          .range(from, from + ROWS_PER_PAGE - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < ROWS_PER_PAGE) break;
      }
      return rows.map(({ players, club_players, created_at, ...row }) => ({
        ...toListRow(row),
        created_at,
        players: readNames(players),
        slots: readSlots(club_players),
      }));
    },
  });

/** The club's matches that wait on this device (started or typed in
 *  without a connection), with their scores from the device's own log. The
 *  server has none of them yet, so the club's list can't show them. */
export const clubQueuedMatchesQuery = (clubId: string) =>
  queryOptions({
    queryKey: queryKeys.device.clubQueuedMatches(clubId),
    queryFn: async (): Promise<{ match: ClubMatch; summary: MatchSummary }[]> =>
      Promise.all(
        (await syncClient.listQueuedMatches())
          .filter((queued) => queued.club_id === clubId)
          .map(async ({ players, club_players, ...queued }) => {
            const row = toListRow(queued);
            return {
              match: {
                ...row,
                created_at: queued.created_at,
                players: readNames(players),
                slots: readSlots(club_players),
                isOnDevice: true,
              },
              summary: summarizeMatch(
                row,
                await syncClient.readLocalEvents(queued.id)
              ),
            };
          })
      ),
    // Reads IndexedDB only: it answers offline too.
    networkMode: 'always',
    staleTime: 0,
  });

export type ClubLatestMatch = RematchSource & {
  id: string;
  ended_at: string | null;
  updated_at: string;
};

/** The club's latest match, if any: setup in the club starts with its
 *  players, as Add result does. */
export const clubLatestMatchQuery = (clubId: string) =>
  queryOptions({
    queryKey: queryKeys.clubs.latest(clubId),
    queryFn: async (): Promise<ClubLatestMatch | null> => {
      // Played last: the latest to end, or a match still on (it counts at
      // its last change). Asked for apart: a game added later to an earlier
      // day is changed now but played then.
      const columns = `id, ${REMATCH_COLUMNS}, ended_at, updated_at` as const;
      const [ended, open] = await Promise.all([
        supabase
          .from('matches')
          .select(columns)
          .eq('club_id', clubId)
          .not('ended_at', 'is', null)
          .order('ended_at', { ascending: false })
          .limit(1),
        supabase
          .from('matches')
          .select(columns)
          .eq('club_id', clubId)
          .is('ended_at', null)
          .order('updated_at', { ascending: false })
          .limit(1),
      ]);
      if (ended.error) throw ended.error;
      if (open.error) throw open.error;
      return latestPlayed([...ended.data, ...open.data]);
    },
  });

/** A match added or finished in the club refreshes its list. A delete
 *  can't be filtered by club, so the delete dialog refreshes it instead. */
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

/** Add names to the club (the owner or an admin typed new ones): only
 *  adds, a name it has already is left as it is and a removed one spelled
 *  the same comes back. The club as saved. */
async function addNames(clubId: string, names: string[]): Promise<Club> {
  const { data, error } = await supabase.rpc('add_club_players', {
    p_club_id: clubId,
    p_names: names,
  });
  if (error) throw readable(error);
  const row = data[0];
  if (!row) throw new Error('This club no longer exists');
  return toClub(row);
}

/** A match's names in play, by slot. */
const namesInPlay = (isDoubles: boolean, names: PlayerNames) =>
  (isDoubles ? (['a1', 'a2', 'b1', 'b2'] as const) : (['a1', 'b1'] as const))
    .map((slot) => ({ slot, name: cleanPlayerName(names[slot]) }))
    .filter(({ name }) => name);

/** The club ids of the names in a match the club has already. */
function knownClubSlots(
  club: Club,
  isDoubles: boolean,
  names: PlayerNames
): Partial<Record<ClubSlot, string>> {
  const slots: Partial<Record<ClubSlot, string>> = {};
  for (const { slot, name } of namesInPlay(isDoubles, names)) {
    const id = findPlayer(club.players, name)?.id;
    if (id) slots[slot] = id;
  }
  return slots;
}

/**
 * The club ids of a match's names, adding any name the club doesn't have
 * yet (typed new on setup or Add result). Returns the slots and the club
 * as saved.
 */
export async function clubSlotsFor(
  club: Club,
  isDoubles: boolean,
  names: PlayerNames
): Promise<{ club: Club; slots: Partial<Record<ClubSlot, string>> }> {
  const wanted = namesInPlay(isDoubles, names);
  const missing = wanted
    .map(({ name }) => name)
    .filter((name) => !findPlayer(club.players, name));
  // The server adds them to the list as saved, whoever else is adding.
  const saved = missing.length ? await addNames(club.id, missing) : club;
  const slots = knownClubSlots(saved, isDoubles, names);
  const left = wanted.find(({ slot }) => !slots[slot]);
  if (left) {
    throw new Error(
      `${left.name} can't join the club: it has ${CLUB_PLAYERS_MAX} players.`
    );
  }
  return { club: saved, slots };
}

/**
 * `clubSlotsFor` for a match that can wait on the device (setup, Add
 * result). When the server can't be reached, a name the club lacks goes
 * without an id and create_match adds it as the match arrives. A refusal
 * (a role gone) still throws.
 */
export const clubSlotsOrLater = (
  club: Club,
  isDoubles: boolean,
  names: PlayerNames
): Promise<{ club: Club; slots: Partial<Record<ClubSlot, string>> }> =>
  clubSlotsFor(club, isDoubles, names).catch((error: unknown) => {
    if (error instanceof RaisedError) throw error;
    return { club, slots: knownClubSlots(club, isDoubles, names) };
  });

/** Add one name to the club (typed in a name picker); the club as saved.
 *  A name it has already is left as it is. */
export const addClubPlayer = (club: Club, name: string): Promise<Club> =>
  addNames(club.id, [name]);

/** One event straight to the server, through the function that checks who
 *  may write: the match's owner or, on a club match, an admin. */
async function appendEvent(
  matchId: string,
  event: {
    id: string;
    ts: string;
    type: string;
    payload: { [key: string]: Json | undefined };
  }
) {
  const { error } = await supabase.rpc('append_event_with_token', {
    p_match_id: matchId,
    p_token: '',
    p_event_id: event.id,
    p_device_id: getDeviceId(),
    p_ts: event.ts,
    p_type: event.type,
    p_payload: event.payload,
  });
  if (error) throw readable(error);
}

/**
 * Fix a typed result's score: one more typed correction, which a replay
 * applies last (its id is newer). The row stays as it was: same players,
 * same day. Online only, as saving one is.
 */
export async function correctTypedResult(
  matchId: string,
  games: GameScore[],
  gamesWon: GameScore
) {
  // Its id sorts after the log's newest, even when the device that saved
  // the score had its clock ahead of this one.
  const { data: newest, error: readError } = await supabase
    .from('events')
    .select('id')
    .eq('match_id', matchId)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) throw readError;
  const now = Date.now();
  const after = newest ? decodeTime(newest.id) + 1 : 0;
  await appendEvent(matchId, {
    id: ulid(Math.max(now, after)),
    ts: new Date(now).toISOString(),
    type: 'score.correct',
    payload: { games, gamesWon, reason: 'typed' },
  });
}

/** The club's columns on a match setup creates. */
export const clubColumns = (
  clubId: string,
  slots: Partial<Record<ClubSlot, string>>
) => ({ club_id: clubId, club_players: slots as Json });

/**
 * Save a result typed in after the game: a finished match in the club, its
 * log the opening serve and the final score. The score was checked with
 * `checkTypedResult`. Without a connection it waits on this device
 * ('queued') and goes up later, like a match started offline.
 */
export function saveTypedResult(input: {
  club: Club;
  /** The signed-in account. The server makes the club's owner the match's
   *  owner; the queue sends the match only while this account is signed in. */
  accountId: string;
  /** The sport's format: its preset and match length. */
  format: Pick<FormatChoice, 'preset' | 'bestOf'>;
  isDoubles: boolean;
  names: PlayerNames;
  slots: Partial<Record<ClubSlot, string>>;
  games: GameScore[];
  gamesWon: GameScore;
  /** When it was played, if not now: a game added to an earlier day's
   *  pairing stays on that day. */
  playedAt?: string;
}): Promise<CreateOutcome> {
  const { club, format, isDoubles, names, games, gamesWon } = input;
  // Ids in order: a replay sorts by id, and two ulid()s in one millisecond
  // aren't ordered.
  const nextId = monotonicFactory();
  const now = Date.now();
  return syncClient.addFinishedMatch(
    {
      ...toMatchInsert(
        ulid(),
        {
          preset: format.preset,
          isDoubles,
          bestOf: format.bestOf,
          players: names,
        },
        input.accountId
      ),
      ...clubColumns(club.id, input.slots),
    },
    [
      {
        id: nextId(now),
        ts: now,
        type: 'match.start',
        serverSide: 'A',
        serverCourt: 'right',
        isDoubles,
      },
      {
        id: nextId(now),
        ts: now + 1,
        type: 'score.correct',
        games,
        gamesWon,
        reason: 'typed',
      },
    ],
    input.playedAt ?? new Date(now + 1).toISOString()
  );
}
