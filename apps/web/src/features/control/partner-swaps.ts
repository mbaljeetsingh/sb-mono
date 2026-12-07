import type { RacquetState, SideId } from '@sb/engine';
import type { PlayerNames } from '@sb/sync';
import type { Cell } from './court-cells';
import type { Orientation } from './court-geometry';
import type { SwapWindows } from './control-derive';

export type PartnerSwap = { side: SideId; label: string };

/**
 * The doubles partner-swap buttons: before the first rally and at the start
 * of any later game. Table-tennis doubles after game one is different: only
 * the SERVING pair chooses who serves first, and it is an event any scorer
 * may write; everywhere else the swap edits the row, so row editors only.
 */
export function partnerSwaps({
  state,
  windows,
  isDoubles,
  isTableTennisChoice,
  canEditMatch,
  players,
  cellsFor,
  orientationFor,
}: {
  state: RacquetState;
  windows: SwapWindows;
  isDoubles: boolean;
  isTableTennisChoice: boolean;
  canEditMatch: boolean;
  players: PlayerNames;
  cellsFor: (side: SideId) => Cell[];
  orientationFor: (side: SideId) => Orientation;
}): PartnerSwap[] {
  if (!isDoubles || !(windows.isPreMatch || windows.isGameStart)) return [];
  const sides: SideId[] = isTableTennisChoice
    ? [state.servingSide]
    : canEditMatch
      ? ['A', 'B']
      : [];
  return sides.map((side) => ({
    side,
    label: isTableTennisChoice
      ? serveChoiceLabel(state, players, side)
      : swapLabel(cellsFor(side), orientationFor(side)),
  }));
}

/** Names in screen order: the top/right team's courts are drawn reversed. */
function swapLabel(cells: Cell[], orientation: Orientation): string {
  const names = cells.map((c) => c.label).filter(Boolean);
  if (names.length !== 2) return 'Swap partners';
  const isReversed = orientation === 'top' || orientation === 'right';
  return (isReversed ? names.reverse() : names).join(' ⇄ ');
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
