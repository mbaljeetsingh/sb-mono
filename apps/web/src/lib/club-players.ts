import { ulid } from 'ulid';

// A club's player list: names the owner keeps, each with an id that stays
// when the name changes, so results follow the player, not the spelling.
// Stored as jsonb on `clubs.players`; a removed player stays in the list
// (their past results keep the name) and leaves the picker and the table.

export type ClubPlayer = { id: string; name: string; isRemoved?: boolean };

export const CLUB_NAME_MAX = 60;
export const PLAYER_NAME_MAX = 40;
/** The database refuses a longer list. */
export const CLUB_PLAYERS_MAX = 300;

const fold = (name: string) => name.trim().toLocaleLowerCase();

/** A name as the list keeps it: spaces collapsed, at most PLAYER_NAME_MAX. */
export const cleanPlayerName = (name: string): string =>
  name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX).trim();

export const newPlayerId = (): string => `p_${ulid().slice(-10).toLowerCase()}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A match's `club_players`: the club player id in each court box. */
export const readSlots = (
  value: unknown
): Partial<Record<'a1' | 'a2' | 'b1' | 'b2', string>> => {
  if (!isRecord(value)) return {};
  const slots: Partial<Record<'a1' | 'a2' | 'b1' | 'b2', string>> = {};
  for (const slot of ['a1', 'a2', 'b1', 'b2'] as const) {
    const id = value[slot];
    if (typeof id === 'string' && id) slots[slot] = id;
  }
  return slots;
};

/** `clubs.players` as a list; anything malformed is dropped. */
export function readClubPlayers(value: unknown): ClubPlayer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!isRecord(entry)) return [];
    const { id, name, isRemoved } = entry;
    if (typeof id !== 'string' || typeof name !== 'string' || !name.trim()) {
      return [];
    }
    return [isRemoved === true ? { id, name, isRemoved } : { id, name }];
  });
}

/** The players still in the club, A to Z. */
export const activePlayers = (players: readonly ClubPlayer[]): ClubPlayer[] =>
  players
    .filter((player) => !player.isRemoved)
    .sort((a, b) => a.name.localeCompare(b.name));

/** A club match as the picker reads it: when it was set up, and who played
 *  (player ids by court box). */
type PlayedMatch = {
  created_at: string;
  slots: Partial<Record<string, string>>;
};

/**
 * The picker's order: whoever played most recently first (the newest match's
 * players, then the one before's, and so on), then everyone who hasn't
 * played yet, A to Z.
 */
export function pickerPlayers(
  players: readonly ClubPlayer[],
  matches: readonly PlayedMatch[]
): ClubPlayer[] {
  const rank = new Map<string, number>();
  const newestFirst = [...matches].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  for (const match of newestFirst) {
    for (const id of Object.values(match.slots)) {
      if (id && !rank.has(id)) rank.set(id, rank.size);
    }
  }
  const last = Number.POSITIVE_INFINITY;
  // A stable sort: players who haven't played stay A to Z.
  return activePlayers(players).sort(
    (a, b) => (rank.get(a.id) ?? last) - (rank.get(b.id) ?? last)
  );
}

/** The active player with this name, ignoring case and spaces around it. */
export const findPlayer = (
  players: readonly ClubPlayer[],
  name: string
): ClubPlayer | undefined =>
  players.find((p) => !p.isRemoved && fold(p.name) === fold(name));

/**
 * Names pasted from a WhatsApp list: one per line or comma, with list
 * numbers, bullets and emoji-free trimming, each name once.
 */
export function parseNameList(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of text.split(/[\n,;]+/)) {
    const name = cleanPlayerName(
      raw.replace(/^\s*(?:\d+\s*[.)\-:]|[-*•·])\s*/u, '')
    );
    if (!name || seen.has(fold(name))) continue;
    seen.add(fold(name));
    names.push(name);
  }
  return names;
}

/**
 * Add names to the list. A name already there is skipped; one that was
 * removed comes back with its id (and its past results).
 */
export function addPlayers(
  players: readonly ClubPlayer[],
  names: readonly string[],
  makeId: () => string = newPlayerId
): ClubPlayer[] {
  const next = [...players];
  for (const raw of names) {
    const name = cleanPlayerName(raw);
    if (!name || findPlayer(next, name)) continue;
    const removed = next.findIndex(
      (p) => p.isRemoved && fold(p.name) === fold(name)
    );
    if (removed >= 0) {
      next[removed] = { id: next[removed]!.id, name };
      continue;
    }
    if (next.length >= CLUB_PLAYERS_MAX) break;
    next.push({ id: makeId(), name });
  }
  return next;
}

/** Rename a player; refused (unchanged list) when another active player
 *  already has the name. */
export function renamePlayer(
  players: readonly ClubPlayer[],
  id: string,
  name: string
): ClubPlayer[] {
  const trimmed = cleanPlayerName(name);
  const taken = findPlayer(players, trimmed);
  if (!trimmed || (taken && taken.id !== id)) return [...players];
  return players.map((p) => (p.id === id ? { ...p, name: trimmed } : p));
}

/** Take a player off the list; their past results keep the name. */
export const removePlayer = (
  players: readonly ClubPlayer[],
  id: string
): ClubPlayer[] =>
  players.map((p) => (p.id === id ? { ...p, isRemoved: true } : p));

/** Each player's name by id, removed players included (past results). */
export const namesById = (
  players: readonly ClubPlayer[]
): Map<string, string> => new Map(players.map((p) => [p.id, p.name]));
