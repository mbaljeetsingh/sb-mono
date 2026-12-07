import type { SideId } from '@sb/engine';
import {
  ArrowLeftRight,
  ArrowUpDown,
  PencilLine,
  Repeat,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLongPress } from '@/hooks/use-long-press';
import { cn } from '@/lib/utils';
import type { PartnerSwap } from './partner-swaps';

// The bar under the court. Pre-match it holds setup (ends, first server); in
// play it is Undo + Correct. Partner swaps and the squash choices sit outside
// both because they are legal in either.
export function ControlFooter({
  isSetup,
  showEnds,
  isSideBySide,
  serveFirstName,
  onSwapEnds,
  onSwapServer,
  onUndo,
  onCorrect,
  serveBox,
  onServeBox,
  setChoice,
  onSetChoice,
  partnerSwaps,
  partnerSwapTitle,
  onSwapPartners,
}: {
  isSetup: boolean;
  showEnds: boolean;
  isSideBySide: boolean;
  serveFirstName: string;
  onSwapEnds: () => void;
  onSwapServer: () => void;
  onUndo: () => void;
  onCorrect: () => void;
  /** Squash: the box the server may switch to, when the choice is open. */
  serveBox: 'left' | 'right' | null;
  onServeBox: () => void;
  /** Classic squash at 8–all: the receiver's name and the two targets. */
  setChoice: { chooser: string; at: number } | null;
  onSetChoice: (to: number) => void;
  partnerSwaps: PartnerSwap[];
  partnerSwapTitle: string;
  onSwapPartners: (side: SideId) => void;
}) {
  const undoPress = useLongPress(onCorrect);
  const EndsIcon = isSideBySide ? ArrowLeftRight : ArrowUpDown;
  return (
    <footer className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-t border-border px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {isSetup ? (
        <>
          {showEnds && (
            <Button
              variant="outline"
              size="lg"
              className="min-w-28 flex-1"
              onClick={onSwapEnds}
            >
              <EndsIcon />
              Ends
            </Button>
          )}
          <Button
            variant="outline"
            size="lg"
            className="min-w-28 flex-1"
            title={`Hand the first serve to ${serveFirstName}`}
            onClick={onSwapServer}
          >
            <Repeat />
            Switch server
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="outline"
            size="lg"
            className="flex-1 select-none"
            title="Undo the last point — long-press to correct the score"
            {...undoPress.handlers}
            onClick={() => {
              if (!undoPress.consumeLongPress()) onUndo();
            }}
          >
            <Undo2 />
            Undo
          </Button>
          {showEnds && (
            <Button variant="ghost" size="lg" onClick={onSwapEnds}>
              <EndsIcon />
              Ends
            </Button>
          )}
          <Button variant="ghost" size="lg" onClick={onCorrect}>
            <PencilLine />
            Correct
          </Button>
        </>
      )}
      {serveBox && (
        <Button
          variant="outline"
          size="lg"
          className="min-w-36 flex-1"
          onClick={onServeBox}
        >
          <ArrowLeftRight />
          Serve from {serveBox} box
        </Button>
      )}
      {setChoice && (
        <>
          <span className="w-full text-[11px] font-semibold text-fg-muted">
            {setChoice.at}–all · {setChoice.chooser} chooses
          </span>
          {[1, 2].map((n) => (
            <Button
              key={n}
              variant="outline"
              size="lg"
              className="flex-1"
              onClick={() => onSetChoice(setChoice.at + n)}
            >
              Set {n === 1 ? 'one' : 'two'} · to {setChoice.at + n}
            </Button>
          ))}
        </>
      )}
      {partnerSwaps.map(({ side, label }) => (
        <Button
          key={side}
          variant="outline"
          size="lg"
          className="min-w-36 flex-1"
          title={partnerSwapTitle}
          onClick={() => onSwapPartners(side)}
        >
          <ArrowLeftRight
            className={cn(side === 'A' ? 'text-team-a' : 'text-team-b')}
          />
          <span className="truncate">{label}</span>
        </Button>
      ))}
    </footer>
  );
}
