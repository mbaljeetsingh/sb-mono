import { type RacquetState, type SideId, slotInCourt } from '@sb/engine';
import type { CourtSide, End, Spot } from './court-types';

// Who stands where, straight from the engine's seat: `seat()` already decided
// who serves and receives, from which court, and where each partner stands
// (`partnerOnRight`). Nothing here reads the score: parity, tennis's deuce/ad
// court and table tennis's cycle all live in the engine.

export type CourtSeat = Pick<
  RacquetState,
  | 'servingSide'
  | 'serverCourt'
  | 'serverSlot'
  | 'receiverSlot'
  | 'partnerOnRight'
>;

export type Role = 'server' | 'receiver' | null;

export type Placement = {
  side: SideId;
  name: string;
  spot: Spot;
  role: Role;
};

/** The same shapes as @sb/sync's TeamNames and PlayerNames, written out so
 *  the court doesn't pull in the sync layer. */
export type CourtNames = {
  teamNames: { a: string; b: string };
  playerNames: { a1: string; a2: string; b1: string; b2: string };
};

const key = (side: SideId) => (side === 'A' ? 'a' : 'b');
const other = (side: SideId): SideId => (side === 'A' ? 'B' : 'A');
const flip = (court: CourtSide): CourtSide =>
  court === 'right' ? 'left' : 'right';

export const endOf = (side: SideId, nearSide: SideId): End =>
  side === nearSide ? 'near' : 'far';

/** The seat at the first serve of a match: `serverSide` serves from the
 *  right court and each team's player 1 stands in its right court. For setup,
 *  before the engine has a match to replay. */
export const openingSeat = (serverSide: SideId): CourtSeat => ({
  servingSide: serverSide,
  serverCourt: 'right',
  serverSlot: 1,
  receiverSlot: 1,
  partnerOnRight: { a: 1, b: 1 },
});

function roleOf(seat: CourtSeat, side: SideId, slot: 1 | 2): Role {
  if (side === seat.servingSide)
    return slot === seat.serverSlot ? 'server' : null;
  return slot === seat.receiverSlot ? 'receiver' : null;
}

/** Who stands in `court`. The server stands where the engine's
 *  `serverCourt` says (badminton's parity court, tennis's deuce/ad side) with
 *  the partner in the other court; the receiving pair hold the courts
 *  `partnerOnRight` gives them. */
function slotAt(seat: CourtSeat, side: SideId, court: CourtSide): 1 | 2 {
  if (side !== seat.servingSide) {
    return slotInCourt(seat.partnerOnRight, side, court);
  }
  const partner = seat.serverSlot === 1 ? 2 : 1;
  return court === seat.serverCourt ? seat.serverSlot : partner;
}

/** Every player on court. Singles stand in the court the serve is played
 *  from and to; squash's server stands in a box and the receiver in the
 *  opposite back quarter. */
export function placements(
  seat: CourtSeat,
  names: CourtNames,
  isDoubles: boolean,
  isSquash: boolean,
  nearSide: SideId
): Placement[] {
  const sides: SideId[] = [seat.servingSide, other(seat.servingSide)];
  if (isSquash) {
    return sides.map((side) => {
      const isServer = side === seat.servingSide;
      return {
        side,
        name: names.teamNames[key(side)],
        role: isServer ? 'server' : 'receiver',
        spot: {
          kind: 'squash',
          area: isServer ? 'box' : 'back',
          court: isServer ? seat.serverCourt : flip(seat.serverCourt),
        },
      };
    });
  }
  if (!isDoubles) {
    return sides.map((side) => ({
      side,
      name: names.teamNames[key(side)],
      role: side === seat.servingSide ? 'server' : 'receiver',
      spot: {
        kind: 'court',
        end: endOf(side, nearSide),
        court: seat.serverCourt,
      },
    }));
  }
  return sides.flatMap((side) =>
    (['right', 'left'] as const).map((court) => {
      const slot = slotAt(seat, side, court);
      return {
        side,
        name: names.playerNames[`${key(side)}${slot}`],
        role: roleOf(seat, side, slot),
        spot: { kind: 'court', end: endOf(side, nearSide), court },
      } satisfies Placement;
    })
  );
}
