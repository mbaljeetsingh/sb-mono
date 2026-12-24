import type { RacquetState, SideId } from '../sports/racquet-shared';
import type { SwapWindows } from './control-derive';
import type { Players as PlayerNames } from './team-names';

export type PartnerSwap = { side: SideId; label: string };

/**
 * The doubles partner-swap buttons: before the first rally and at the start
 * of any later game. A swap that is logged, once the match has begun
 * (`canLogPartnerSwap`), is open to any scorer, one that edits the row only
 * to who may edit it. Table-tennis doubles after game one is different: only
 * the SERVING pair chooses who serves first, an event too.
 */
export function partnerSwaps({
  state,
  windows,
  isDoubles,
  isTableTennisChoice,
  isLogged,
  canEditMatch,
  players,
  nearSide,
}: {
  state: RacquetState;
  windows: SwapWindows;
  isDoubles: boolean;
  isTableTennisChoice: boolean;
  isLogged: boolean;
  canEditMatch: boolean;
  players: PlayerNames;
  /** The team drawn at the near end of the court (bottom, or left). */
  nearSide: SideId;
}): PartnerSwap[] {
  if (!isDoubles || !(windows.isPreMatch || windows.isGameStart)) return [];
  const sides: SideId[] = isTableTennisChoice
    ? [state.servingSide]
    : isLogged || canEditMatch
      ? ['A', 'B']
      : [];
  return sides.map((side) => ({
    side,
    label: isTableTennisChoice
      ? serveChoiceLabel(state, players, side)
      : swapLabel(state, players, side, side !== nearSide),
  }));
}

/** The pair in screen order. Each team's left court is on the screen's left
 *  (top, in landscape) at the near end; the far team faces the other way. */
function swapLabel(
  state: RacquetState,
  players: PlayerNames,
  side: SideId,
  isFar: boolean
): string {
  const key = side === 'A' ? 'a' : 'b';
  const onRight = state.partnerOnRight[key];
  const names = [
    players[`${key}${onRight === 1 ? 2 : 1}`],
    players[`${key}${onRight}`],
  ].map((n) => n?.trim() ?? '');
  if (!names.every(Boolean)) return 'Swap partners';
  return (isFar ? names.reverse() : names).join(' ⇄ ');
}

function serveChoiceLabel(
  state: RacquetState,
  players: PlayerNames,
  side: SideId
): string {
  const pair =
    side === 'A' ? [players.a1, players.a2] : [players.b1, players.b2];
  const name = pair[state.serverSlot === 1 ? 1 : 0]?.trim();
  return name ? `${name} serves first` : 'Other partner serves';
}
