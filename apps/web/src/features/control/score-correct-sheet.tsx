import type { GameScore } from '@sb/engine';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const toCount = (raw: string) => Math.max(0, Number.parseInt(raw, 10) || 0);

export function ScoreCorrectSheet({
  open,
  onOpenChange,
  ...form
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & CorrectionFormProps) {
  return (
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85vh] max-w-lg rounded-t-2xl"
      >
        {open && <CorrectionForm {...form} />}
      </SheetContent>
    </Sheet>
  );
}

type CorrectionFormProps = {
  games: GameScore[];
  gamesWon: GameScore;
  gamesToWin: number;
  /** "game", or "set" under tennis scoring where each row is a set. */
  unit: string;
  names: { a: string; b: string };
  onApply: (games: GameScore[], gamesWon: GameScore) => void;
};

// Recorded as one score.correct event. Seeded from the score when it opens;
// games won are capped at what the format allows.
function CorrectionForm({
  games,
  gamesWon,
  gamesToWin,
  unit,
  names,
  onApply,
}: CorrectionFormProps) {
  const [rows, setRows] = useState(() =>
    games.map((g) => ({ a: String(g.a), b: String(g.b) }))
  );
  const [won, setWon] = useState(() => ({
    a: String(gamesWon.a),
    b: String(gamesWon.b),
  }));
  const setCell = (i: number, side: 'a' | 'b', value: string) =>
    setRows((current) =>
      current.map((row, j) => (j === i ? { ...row, [side]: value } : row))
    );
  const cap = (raw: string) => Math.min(toCount(raw), gamesToWin);
  const apply = () =>
    onApply(
      rows
        .map((r) => ({ a: toCount(r.a), b: toCount(r.b) }))
        .filter((g) => g.a > 0 || g.b > 0),
      { a: cap(won.a), b: cap(won.b) }
    );
  const input = (side: 'a' | 'b') =>
    cn(
      'h-10 flex-1 border-l-4 text-center font-mono text-base font-semibold tabular-nums',
      side === 'a' ? 'border-l-team-a' : 'border-l-team-b'
    );

  return (
    <>
      <SheetHeader className="px-5 pt-5 pb-2">
        <SheetTitle className="text-lg font-semibold">Fix the score</SheetTitle>
        <SheetDescription className="text-[11px]">
          Recorded as a score correction · undoable
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-2 overflow-y-auto px-5">
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <span className="w-8" />
          <span className="flex-1 truncate text-center text-team-a">
            {names.a || 'Team A'}
          </span>
          <span className="w-3" />
          <span className="flex-1 truncate text-center text-team-b">
            {names.b || 'Team B'}
          </span>
        </div>
        {rows.map((row, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional games
          <div key={i} className="flex items-center gap-2">
            <span className="w-8 text-[11px] font-semibold text-fg-subtle">
              {unit[0]!.toUpperCase()}
              {i + 1}
            </span>
            <Input
              aria-label={`${names.a || 'Team A'}, ${unit} ${i + 1}`}
              type="number"
              inputMode="numeric"
              min={0}
              value={row.a}
              onChange={(e) => setCell(i, 'a', e.target.value)}
              className={input('a')}
            />
            <span className="text-fg-muted">—</span>
            <Input
              aria-label={`${names.b || 'Team B'}, ${unit} ${i + 1}`}
              type="number"
              inputMode="numeric"
              min={0}
              value={row.b}
              onChange={(e) => setCell(i, 'b', e.target.value)}
              className={input('b')}
            />
          </div>
        ))}
        {gamesToWin > 1 && (
          <>
            <p className="mt-2 text-[11px] font-bold tracking-wider text-fg-subtle uppercase">
              {unit === 'set' ? 'Sets won' : 'Games won'}
            </p>
            <div className="flex items-center gap-2">
              {(['a', 'b'] as const).map((side) => (
                <Input
                  key={side}
                  aria-label={`${names[side] || `Team ${side.toUpperCase()}`} ${unit}s won`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={gamesToWin}
                  value={won[side]}
                  onChange={(e) => setWon({ ...won, [side]: e.target.value })}
                  className={input(side)}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <SheetFooter className="flex-row px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Button className="h-10 flex-2 font-semibold" onClick={apply}>
          Apply correction
        </Button>
      </SheetFooter>
    </>
  );
}
