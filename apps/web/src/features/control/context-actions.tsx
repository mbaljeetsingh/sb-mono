import type { PartnerSwap, SideId } from '@sb/engine';
import { ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CourtTools, CourtToolsRow, TOOL } from './court-tools';

// The row over the main actions: the court tools (ends, first server and,
// on a desktop, the court's view) and the choices that are only open for a
// moment: which partner starts right before the first rally, squash's
// service box at the start of a hand and its set-one / set-two call at 8-all,
// and ending a table tennis game at 7–0, for those who play it that way.
// The row is always there, so the court never jumps as they come and go.

export type ContextModel = {
  isPreMatch: boolean;
  /** Offer the ends swap: before play, at a game's start, or when due. */
  showEnds: boolean;
  isEndsChangeDue: boolean;
  serveFirstName: string;
  serveBox: 'left' | 'right' | null;
  setChoice: { chooser: string; at: number } | null;
  canEndAtSevenNil: boolean;
  partnerSwaps: PartnerSwap[];
  partnerSwapTitle: string;
};

export type ContextHandlers = {
  onSwapEnds: () => void;
  onSwapServer: () => void;
  onServeBox: () => void;
  onSetChoice: (to: number) => void;
  onEndAtSevenNil: () => void;
  onSwapPartners: (side: SideId) => void;
};

export function ContextActions({
  model,
  on,
  turn,
  hasKeys = false,
  className,
}: {
  /** Absent while this device can't score or a game-end guard is up. */
  model: ContextModel | null;
  on: ContextHandlers;
  /** Desktop: turn the court, whatever else is on offer. */
  turn?: { isFromBehind: boolean; onTurn: () => void };
  hasKeys?: boolean;
  className?: string;
}) {
  const setChoice = model?.setChoice;
  return (
    <CourtToolsRow className={className}>
      <CourtTools
        onChangeEnds={model?.showEnds ? on.onSwapEnds : undefined}
        isEndsDue={model?.isEndsChangeDue}
        onSwitchServer={model?.isPreMatch ? on.onSwapServer : undefined}
        nextServer={model?.serveFirstName}
        turn={turn}
        hasKeys={hasKeys}
      />
      {model?.serveBox && (
        <Button variant="outline" className={TOOL} onClick={on.onServeBox}>
          <ArrowLeftRight />
          Serve from {model.serveBox} box
        </Button>
      )}
      {setChoice && (
        <>
          <span className="w-full text-right text-xs font-semibold text-muted-foreground">
            {setChoice.at}-all. {setChoice.chooser} chooses
          </span>
          {[1, 2].map((n) => (
            <Button
              key={n}
              variant="outline"
              className={TOOL}
              onClick={() => on.onSetChoice(setChoice.at + n)}
            >
              Set {n === 1 ? 'one' : 'two'}, to {setChoice.at + n}
            </Button>
          ))}
        </>
      )}
      {model?.canEndAtSevenNil && (
        <Button variant="outline" className={TOOL} onClick={on.onEndAtSevenNil}>
          End game at 7–0
        </Button>
      )}
      {model?.partnerSwaps.map(({ side, label }) => (
        <Button
          key={side}
          variant="outline"
          className={TOOL}
          title={model.partnerSwapTitle}
          onClick={() => on.onSwapPartners(side)}
        >
          <ArrowLeftRight
            className={side === 'A' ? 'text-team-a-text' : 'text-team-b-text'}
          />
          <span className="truncate">{label}</span>
        </Button>
      ))}
    </CourtToolsRow>
  );
}
