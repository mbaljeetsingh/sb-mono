import {
  type RacquetConfig,
  type RacquetState,
  type SideId,
  slotInCourt,
} from '@sb/engine';
import type { MatchEvent, PlayerNames, TeamNames } from '@sb/sync';
import {
  isGlowing,
  lastPointWinner,
  pointChip,
  scoreLabel,
  serverNumber,
  setGames,
} from './control-derive';

// Who stands in each service court of one team's half, from the engine's
// `partnerOnRight`: badminton and pickleball partners swap courts when their
// team wins on serve, tennis and padel partners keep their halves. Singles
// shows the lone name in the court the score parity puts them in.

export type Court = 'left' | 'right';
export type Cell = { court: Court; label: string };

type Names = { teamNames: TeamNames; players: PlayerNames };
type SeatState = Pick<
  RacquetState,
  'servingSide' | 'serverCourt' | 'serverSlot' | 'partnerOnRight'
>;

const teamKey = (side: SideId) => (side === 'A' ? 'a' : 'b');

export function courtCells(
  state: SeatState,
  side: SideId,
  names: Names,
  isDoubles: boolean
): [Cell, Cell] {
  const key = teamKey(side);
  if (!isDoubles) {
    const name = names.teamNames[key];
    return [
      { court: 'left', label: state.serverCourt === 'left' ? name : '' },
      { court: 'right', label: state.serverCourt === 'right' ? name : '' },
    ];
  }
  const onRight = state.partnerOnRight[key];
  const player = (slot: 1 | 2) => names.players[`${key}${slot}`];
  return [
    { court: 'left', label: player(onRight === 1 ? 2 : 1) },
    { court: 'right', label: player(onRight) },
  ];
}

/** The Serves pill follows the serving PLAYER, not the court: in tennis one
 *  player serves the whole game while the court alternates every point. */
export function isServerCell(
  state: SeatState,
  side: SideId,
  court: Court,
  isDoubles: boolean
): boolean {
  if (state.servingSide !== side) return false;
  if (!isDoubles) return state.serverCourt === court;
  return slotInCourt(state.partnerOnRight, side, court) === state.serverSlot;
}

export type HalfCell = Cell & { isServer: boolean; isReceiver: boolean };

/** Everything one team's half draws. */
export type HalfView = {
  side: SideId;
  /** Spoken only: the tap target's name. Doubles says "Team A" rather than
   *  naming one partner. */
  name: string;
  score: string | number;
  setGames: number | null;
  gamesWon: number;
  totalSlots: number;
  chip: string | null;
  cells: HalfCell[];
  isServing: boolean;
  isGlowing: boolean;
  isLastWinner: boolean;
  serverNumber?: 1 | 2;
  cards: RacquetState['cards']['a'];
  isMatchOver: boolean;
};

export function halfView(
  side: SideId,
  state: RacquetState,
  config: RacquetConfig,
  events: readonly MatchEvent[],
  names: Names,
  isDoubles: boolean
): HalfView {
  const isServing = state.servingSide === side && !state.matchOver;
  const cells = courtCells(state, side, names, isDoubles).map((cell) => ({
    ...cell,
    isServer:
      !state.matchOver && isServerCell(state, side, cell.court, isDoubles),
    // With two opponents on court the diagonal-only receiving rule isn't
    // obvious, so doubles names the receiving court.
    isReceiver:
      isDoubles &&
      !isServing &&
      !state.matchOver &&
      cell.court === state.serverCourt,
  }));
  return {
    side,
    name: (!isDoubles && names.teamNames[teamKey(side)]) || `Team ${side}`,
    score: scoreLabel(state, config, side),
    setGames: setGames(state, config, side),
    gamesWon: state.gamesWon[teamKey(side)],
    totalSlots: config.gamesToWin + 1,
    chip: pointChip(state, side),
    cells,
    isServing,
    isGlowing: isGlowing(state, side),
    isLastWinner: lastPointWinner(events) === side,
    serverNumber: serverNumber(state, config, side),
    cards: state.cards[teamKey(side)],
    isMatchOver: state.matchOver,
  };
}
