import { joinNames, legalDoubles, type Players } from '@sb/engine';
import type { CourtNames } from './court-seat';
import type { CourtZone } from './court-types';

// The setup court's model: which name field a tapped box fills, and how the
// names on court decide singles or doubles. One player per side is singles,
// a partner on either side makes it doubles (where the sport allows both).

/** A name field on the setup court: team a or b, player 1 or the partner. */
export type Slot = keyof Players;

const teamKey = (side: 'A' | 'B') => (side === 'A' ? 'a' : 'b');

/** The field a tapped zone fills. Setup draws `openingSeat`, where each
 *  team's player 1 stands in its right court and the partner in its left.
 *  A side with nobody on it takes its first player from either box: one
 *  name is singles, and only a second one on a side makes it doubles. */
export const slotForZone = (
  zone: CourtZone,
  players?: Players,
  isDoubles = false
): Slot => {
  const team = teamKey(zone.side);
  const isPartnerBox = zone.kind === 'box' && zone.court === 'left';
  if (isPartnerBox && players && isSideEmpty(team, players, isDoubles)) {
    return `${team}1`;
  }
  return `${team}${isPartnerBox ? 2 : 1}`;
};

const isSideEmpty = (team: 'a' | 'b', players: Players, isDoubles: boolean) =>
  !players[`${team}1`].trim() && !(isDoubles && players[`${team}2`].trim());

/** The service court a slot's player is drawn in before the toss. */
export const zoneForSlot = (slot: Slot): CourtZone => ({
  kind: 'box',
  side: slot[0] === 'a' ? 'A' : 'B',
  court: isPartnerSlot(slot) ? 'left' : 'right',
});

export const isPartnerSlot = (slot: Slot) => slot.endsWith('2');

/** Singles or doubles, from who is on court. */
export const doublesFor = (sport: string, players: Players): boolean =>
  legalDoubles(sport, !!(players.a2.trim() || players.b2.trim()));

/** The court's names: joined pairs in doubles, the same encoding
 *  `toMatchInsert` writes, since the court reads team names in singles. */
export const courtNamesOf = (isDoubles: boolean, p: Players): CourtNames => ({
  teamNames: {
    a: isDoubles ? joinNames(p.a1, p.a2) : p.a1.trim(),
    b: isDoubles ? joinNames(p.b1, p.b2) : p.b1.trim(),
  },
  playerNames: isDoubles ? p : { ...p, a2: '', b2: '' },
});

/** Whether a slot's name is on court now. Partners count only in doubles. */
export const isInPlay = (slot: Slot, isDoubles: boolean) =>
  isDoubles || !isPartnerSlot(slot);

/** Names already on court, except the one being edited: the picker hides
 *  them, since nobody plays against themselves. */
export const namesOnCourt = (
  players: Players,
  isDoubles: boolean,
  editing: Slot | null
): string[] =>
  (Object.keys(players) as Slot[])
    .filter((slot) => slot !== editing && isInPlay(slot, isDoubles))
    .map((slot) => players[slot].trim())
    .filter(Boolean);

/** The picker's heading for a slot. */
export function pickerTitle(
  slot: Slot,
  players: Players,
  isDoubles: boolean
): string {
  const current = isInPlay(slot, isDoubles) ? players[slot].trim() : '';
  if (current) return `Change ${current}`;
  const mateSlot = `${slot[0]}${slot[1] === '1' ? 2 : 1}` as Slot;
  const mate = isInPlay(mateSlot, isDoubles) ? players[mateSlot].trim() : '';
  return mate ? `Partner of ${mate}` : 'Add a player';
}

/**
 * The picker's line under its heading: the team and its end. Not a service
 * court: a side's first player is drawn in the right box whichever box was
 * tapped, so naming a box contradicted the tap. Squash has no ends.
 */
export function pickerDescription(slot: Slot, sport: string): string {
  const side = slot[0] === 'a' ? 'A' : 'B';
  if (sport === 'squash') return `Team ${side}`;
  return `Team ${side}, ${side === 'A' ? 'near' : 'far'} end`;
}

/** Setup's Change ends: each team's names to the other end. Team A is
 *  whoever stands at the near end when the match starts, and serves first,
 *  as after Change ends before the first point on the match. */
export const swapEnds = (p: Players): Players => ({
  a1: p.b1,
  a2: p.b2,
  b1: p.a1,
  b2: p.a2,
});
