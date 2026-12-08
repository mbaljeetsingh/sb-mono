import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLongPress } from '@/hooks/use-long-press';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';

// Undo always says what it undoes, so a point given to the wrong team is
// caught before the next rally. Long-press opens score correction.

export const INVERSE =
  'bg-foreground text-background hover:bg-foreground/90 aria-disabled:opacity-60';

export function UndoButton({
  summary,
  onUndo,
  onCorrect,
  keycap,
  className,
}: {
  /** "Point to Arjun / Ravi, 14–12"; null when there is nothing to undo. */
  summary: string | null;
  onUndo: () => void;
  onCorrect: () => void;
  keycap?: string;
  className?: string;
}) {
  const press = useLongPress(onCorrect);
  return (
    <Button
      className={cn(
        'h-14 min-w-0 justify-start gap-2.5 rounded-2xl pr-3 pl-3.5 text-left select-none',
        INVERSE,
        className
      )}
      title="Undo the last point. Long-press to correct the score."
      {...press.handlers}
      onClick={() => {
        if (press.consumeLongPress()) return;
        if (summary) onUndo();
      }}
      aria-disabled={!summary}
    >
      <Undo2 className="size-5" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base leading-tight font-bold">Undo</span>
        <span className="truncate text-xs font-medium opacity-70">
          {summary ?? 'Nothing to undo yet'}
        </span>
      </span>
      {keycap && (
        <Keycap className="bg-background text-foreground">{keycap}</Keycap>
      )}
    </Button>
  );
}
