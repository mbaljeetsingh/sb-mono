import type { GameScore, RacquetState } from '@sb/engine';
import { ArrowUpDown, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// The two boundary dialogs. Neither dismisses on Escape or an outside tap:
// each is a decision the operator must make explicitly.

function BoundaryDialog({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog open dismissible={false}>
      <DialogContent
        showCloseButton={false}
        className="gap-4 p-8 text-center sm:max-w-sm"
      >
        <DialogDescription className="text-[11px] font-bold tracking-[0.08em] text-success uppercase">
          {eyebrow}
        </DialogDescription>
        <DialogTitle className="text-2xl font-semibold">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** A game reads winner–loser with the loser dimmed; the match reads A–B. */
function Scoreline({
  a,
  b,
  isMatch,
}: {
  a: number;
  b: number;
  isMatch?: boolean;
}) {
  return (
    <div
      className={cn(
        'score flex items-baseline justify-center gap-2 font-bold',
        isMatch ? 'text-[90px]' : 'text-[72px]'
      )}
    >
      <span>{a}</span>
      <span className="text-[0.66em] opacity-40">–</span>
      <span className={isMatch ? undefined : 'opacity-60'}>{b}</span>
    </div>
  );
}

// A mis-tapped winning rally is the commonest mistake at a boundary.
function UndoButton({ onUndo }: { onUndo: () => void }) {
  return (
    <Button variant="ghost" className="text-fg-muted" onClick={onUndo}>
      <Undo2 />
      Undo last point
    </Button>
  );
}

export function GameOverDialog({
  unit,
  gameNumber,
  winnerName,
  game,
  gamesWon,
  sidesSwapped,
  showEnds,
  onSwapEnds,
  onStartNext,
  onUndo,
}: {
  unit: string;
  gameNumber: number;
  winnerName: string;
  game: GameScore;
  gamesWon: GameScore;
  sidesSwapped: boolean;
  showEnds: boolean;
  onSwapEnds: () => void;
  onStartNext: () => void;
  onUndo: () => void;
}) {
  const Unit = unit.charAt(0).toUpperCase() + unit.slice(1);
  return (
    <BoundaryDialog
      eyebrow={`${Unit} ${gameNumber} complete`}
      title={`${winnerName} wins`}
    >
      <Scoreline a={Math.max(game.a, game.b)} b={Math.min(game.a, game.b)} />
      <p className="text-sm text-fg-muted">
        Match standing{' '}
        <span className="font-semibold text-foreground">
          {gamesWon.a}–{gamesWon.b}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        {showEnds && (
          <Button variant="outline" size="lg" onClick={onSwapEnds}>
            <ArrowUpDown />
            Swap ends
            {sidesSwapped && (
              <span className="text-[11px] text-fg-subtle">· swapped</span>
            )}
          </Button>
        )}
        <Button size="lg" className="h-12 font-semibold" onClick={onStartNext}>
          Start {Unit} {gameNumber + 1}
        </Button>
        <UndoButton onUndo={onUndo} />
      </div>
    </BoundaryDialog>
  );
}

const END_LABELS = {
  walkover: 'Walkover',
  retirement: 'Retirement',
  default: 'Default',
  normal: 'Match complete',
} as const;

export function MatchOverDialog({
  endReason,
  winnerName,
  gamesWon,
  onRematch,
  onBack,
  onUndo,
}: {
  endReason: RacquetState['endReason'];
  winnerName: string;
  gamesWon: GameScore;
  onRematch: () => void;
  onBack: () => void;
  onUndo: () => void;
}) {
  const reason = endReason ?? 'normal';
  return (
    <BoundaryDialog eyebrow={END_LABELS[reason]} title={`${winnerName} wins`}>
      {reason === 'normal' && (
        <Scoreline a={gamesWon.a} b={gamesWon.b} isMatch />
      )}
      <div className="flex flex-col gap-2">
        <Button size="lg" className="h-12 font-semibold" onClick={onRematch}>
          Rematch — same teams
        </Button>
        <Button variant="ghost" onClick={onBack}>
          Back to match
        </Button>
        <UndoButton onUndo={onUndo} />
      </div>
    </BoundaryDialog>
  );
}
