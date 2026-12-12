import { ArrowLeftRight, Eraser, Repeat, RotateCwSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';

// The court's own controls, set before play: which end each team takes, who
// serves first and, on a desktop, which way the court is drawn. One look on
// setup and on the match: centred under the court, or sharing a narrow row
// (a phone's) evenly.

export const TOOL = 'h-11 rounded-xl px-4';

export type CourtToolsProps = {
  /** Change ends; absent when not on offer (squash, mid-game). */
  onChangeEnds?: () => void;
  /** The rules call for the change now: stronger, and says so. */
  isEndsDue?: boolean;
  /** Who serves first; absent once play has started. */
  onSwitchServer?: () => void;
  /** Named in the tooltip: who would serve after switching. */
  nextServer?: string;
  /** Setup: take every player off the court. */
  onClear?: () => void;
  /** Desktop only: the court seen from the side or from behind. */
  turn?: { isFromBehind: boolean; onTurn: () => void };
  /** Desktop: show the E key on Change ends. */
  hasKeys?: boolean;
  /** Setup before any player is on court: ends and server shown, disabled. */
  isDisabled?: boolean;
};

export function CourtTools({
  onChangeEnds,
  isEndsDue = false,
  onSwitchServer,
  nextServer,
  onClear,
  turn,
  hasKeys = false,
  isDisabled = false,
}: CourtToolsProps) {
  return (
    <>
      {onChangeEnds && (
        <Button
          type="button"
          variant={isEndsDue ? 'secondary' : 'outline'}
          className={TOOL}
          disabled={isDisabled}
          onClick={onChangeEnds}
        >
          <ArrowLeftRight />
          <Label>{isEndsDue ? 'Change ends now' : 'Change ends'}</Label>
          {hasKeys && <Keycap className="h-5.5 min-w-5.5 text-xs">E</Keycap>}
        </Button>
      )}
      {onSwitchServer && (
        <Button
          type="button"
          variant="outline"
          className={TOOL}
          title={
            nextServer ? `Hand the first serve to ${nextServer}` : undefined
          }
          disabled={isDisabled}
          onClick={onSwitchServer}
        >
          <Repeat />
          <Label>Switch server</Label>
        </Button>
      )}
      {onClear && (
        <Button
          type="button"
          variant="outline"
          className={TOOL}
          aria-label="Clear players"
          title="Take every player off the court"
          disabled={isDisabled}
          onClick={onClear}
        >
          <Eraser />
          <Label>Clear</Label>
        </Button>
      )}
      {turn && (
        <Button
          type="button"
          variant="outline"
          className={TOOL}
          title={turn.isFromBehind ? 'View from the side' : 'View from behind'}
          onClick={turn.onTurn}
        >
          <RotateCwSquare />
          <Label>Turn court</Label>
        </Button>
      )}
    </>
  );
}

/** Squeezed beside Undo and Match (phone landscape), the tools go icon-only;
 *  the label stays for screen readers. */
function Label({ children }: { children: React.ReactNode }) {
  return <span className="@max-xs:sr-only">{children}</span>;
}

/** The row the tools sit in: centred, or the full width shared evenly when
 *  it's narrow, and kept at one button's height when empty, so the court
 *  never moves as they come and go. */
export function CourtToolsRow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        '@container flex min-h-11 w-full shrink-0 flex-wrap items-center justify-center gap-2 @max-lg:*:flex-1',
        className
      )}
    >
      {children}
    </div>
  );
}
