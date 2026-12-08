import type { SideId, PartnerSwap } from '@sb/engine';
import { ArrowLeftRight, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';

// The choices that are only open for a moment: before the first rally (ends,
// first server, which partner starts right), when ends are due, squash's
// service box at the start of a hand and its set-one / set-two call at 8-all.
// Compact and to the right, over Match; the layouts keep a row for them
// whether shown or not, so the court never jumps when they come and go.

export type ContextModel = {
  isPreMatch: boolean;
  /** Offer the ends swap: before play, at a game's start, or when due. */
  showEnds: boolean;
  isEndsChangeDue: boolean;
  serveFirstName: string;
  serveBox: 'left' | 'right' | null;
  setChoice: { chooser: string; at: number } | null;
  partnerSwaps: PartnerSwap[];
  partnerSwapTitle: string;
};

export type ContextHandlers = {
  onSwapEnds: () => void;
  onSwapServer: () => void;
  onServeBox: () => void;
  onSetChoice: (to: number) => void;
  onSwapPartners: (side: SideId) => void;
};

export const hasContextActions = (m: ContextModel) =>
  m.showEnds ||
  m.isPreMatch ||
  !!m.serveBox ||
  !!m.setChoice ||
  m.partnerSwaps.length > 0;

const ITEM = 'h-11 rounded-xl px-4';

export function ContextActions({
  model,
  on,
  className,
}: {
  model: ContextModel;
  on: ContextHandlers;
  className?: string;
}) {
  if (!hasContextActions(model)) return null;
  const { setChoice } = model;
  return (
    <div
      className={cn('flex flex-wrap items-center justify-end gap-2', className)}
    >
      {model.showEnds && (
        <ChangeEndsButton
          isDue={model.isEndsChangeDue}
          onClick={on.onSwapEnds}
          className={ITEM}
        />
      )}
      {model.isPreMatch && (
        <Button
          variant="outline"
          className={ITEM}
          title={`Hand the first serve to ${model.serveFirstName}`}
          onClick={on.onSwapServer}
        >
          <Repeat />
          Switch server
        </Button>
      )}
      {model.serveBox && (
        <Button variant="outline" className={ITEM} onClick={on.onServeBox}>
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
              className={ITEM}
              onClick={() => on.onSetChoice(setChoice.at + n)}
            >
              Set {n === 1 ? 'one' : 'two'}, to {setChoice.at + n}
            </Button>
          ))}
        </>
      )}
      {model.partnerSwaps.map(({ side, label }) => (
        <Button
          key={side}
          variant="outline"
          className={ITEM}
          title={model.partnerSwapTitle}
          onClick={() => on.onSwapPartners(side)}
        >
          <ArrowLeftRight
            className={side === 'A' ? 'text-team-a-text' : 'text-team-b-text'}
          />
          <span className="truncate">{label}</span>
        </Button>
      ))}
    </div>
  );
}

/** Change ends under the court: here, and on setup before the match exists. */
export function ChangeEndsButton({
  isDue = false,
  onClick,
  className,
}: {
  /** The rules call for it now: stronger, and says so. */
  isDue?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant={isDue ? 'secondary' : 'outline'}
      className={cn('h-11 rounded-xl', className)}
      onClick={onClick}
    >
      <ArrowLeftRight />
      {isDue ? 'Change ends now' : 'Change ends'}
    </Button>
  );
}

/** Desktop's Change ends, with its E key: the match's controls row and the
 *  setup court. */
export function ChangeEndsKeyButton({
  isDue = false,
  onClick,
  className,
}: {
  isDue?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      className={cn('h-14 gap-2.5 rounded-2xl px-5 text-[15px]', className)}
      onClick={onClick}
    >
      <ArrowLeftRight className="size-5" />
      {isDue ? 'Change ends now' : 'Change ends'}
      <Keycap>E</Keycap>
    </Button>
  );
}
