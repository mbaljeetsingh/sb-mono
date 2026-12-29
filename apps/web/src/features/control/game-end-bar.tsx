import { breakLabel, type GameEndBoundary, secondsLeft } from '@sb/engine';
import { ArrowLeftRight, Play, Trophy, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useNow } from '@sb/app';
import { cn } from '@/lib/utils';
import { INVERSE } from './undo-button';

// The guard after a game- or match-ending rally: court taps are paused and
// this bar says what happened, so a stray tap can't score the next game while
// the scorer checks. Not a dialog: the score stays in view.

export type Boundary = GameEndBoundary;

export function GameEndBar({
  boundary,
  breakSeconds,
  onUndo,
  onNext,
  onChangeEnds,
  isEndsDue = false,
  className,
}: {
  boundary: Boundary;
  breakSeconds: number;
  onUndo: () => void;
  /** Start the next game, or open the end-of-match flow. */
  onNext: () => void;
  /** Between games, where ends change. */
  onChangeEnds?: () => void;
  /** The rules call for the change now: stronger, and says so on a phone too. */
  isEndsDue?: boolean;
  className?: string;
}) {
  const { winner } = boundary;
  return (
    <section
      aria-live="polite"
      className={cn(
        'flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-[0_-8px_24px_rgb(0_0_0/0.25)]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {boundary.lead}{' '}
          {winner && (
            <span
              className={
                winner.side === 'A' ? 'text-team-a-text' : 'text-team-b-text'
              }
            >
              {winner.name}
            </span>
          )}
        </h2>
        {onChangeEnds && (
          <Button
            variant={isEndsDue ? 'secondary' : 'ghost'}
            size="sm"
            aria-label={isEndsDue ? 'Change ends now' : 'Change ends'}
            onClick={onChangeEnds}
          >
            <ArrowLeftRight />
            {isEndsDue ? (
              'Change ends now'
            ) : (
              <span className="max-sm:hidden">Change ends</span>
            )}
          </Button>
        )}
      </div>
      {/* A phone on its side has no height to spare: the title and the
          buttons say enough, and the score above must stay in view. */}
      <p className="text-[13px] leading-snug text-muted-foreground [@media(max-height:500px)]:hidden">
        {boundary.detail}
      </p>
      <div className="flex gap-2">
        <BarButton
          className="bg-secondary text-secondary-foreground hover:bg-secondary/80"
          icon={<Undo2 />}
          label={boundary.undoLabel}
          detail={boundary.backTo}
          onClick={onUndo}
        />
        <BarButton
          className={INVERSE}
          icon={boundary.isMatchOver ? <Trophy /> : <Play />}
          label={boundary.nextLabel}
          detail={
            boundary.isMatchOver ? (
              'Result and rematch'
            ) : (
              <BreakClock since={boundary.breakSince} seconds={breakSeconds} />
            )
          }
          onClick={onNext}
        />
      </div>
    </section>
  );
}

function BarButton({
  className,
  icon,
  label,
  detail,
  onClick,
}: {
  className: string;
  icon: ReactNode;
  label: string;
  detail: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button
      className={cn(
        'h-13 min-w-0 flex-1 justify-center gap-2 rounded-2xl px-2.5 [&_svg:not([class*=size-])]:size-5',
        className
      )}
      onClick={onClick}
    >
      {icon}
      <span className="flex min-w-0 flex-col text-left leading-tight">
        <span className="truncate text-[15px] font-semibold">{label}</span>
        <span className="truncate text-[11px] font-medium opacity-75">
          {detail}
        </span>
      </span>
    </Button>
  );
}

/** Ticks once a second, so only this line re-renders. */
function BreakClock({
  since,
  seconds,
}: {
  since: number | null;
  seconds: number;
}) {
  const now = useNow(1000);
  return breakLabel(since && secondsLeft(since, now, seconds * 1000));
}
