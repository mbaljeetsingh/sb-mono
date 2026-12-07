import type { GameScore } from '@sb/engine';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FloorSheet } from './floor-sheet';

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
    <FloorSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Correct the score"
      description="Saved as one correction, so Undo takes it back."
    >
      {open && <CorrectionForm {...form} />}
    </FloorSheet>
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
      'h-14 flex-1 rounded-xl text-center text-2xl font-bold tabular-nums md:text-2xl [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
      side === 'a' ? 'caret-team-a' : 'caret-team-b'
    );
  const word = unit === 'set' ? 'Set' : 'Game';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-base font-semibold">
        <span className="w-20" />
        <span className="flex-1 truncate text-center text-team-a">
          {names.a || 'Team A'}
        </span>
        <span className="flex-1 truncate text-center text-team-b">
          {names.b || 'Team B'}
        </span>
      </div>
      {rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional games
        <div key={i} className="flex items-center gap-3">
          <span className="w-20 text-sm text-muted-foreground">
            {word} {i + 1}
          </span>
          {(['a', 'b'] as const).map((side) => (
            <Input
              key={side}
              aria-label={`${names[side] || `Team ${side.toUpperCase()}`}, ${unit} ${i + 1}`}
              type="number"
              inputMode="numeric"
              min={0}
              value={row[side]}
              onChange={(e) => setCell(i, side, e.target.value)}
              className={input(side)}
            />
          ))}
        </div>
      ))}
      {gamesToWin > 1 && (
        <div className="flex items-center gap-3">
          <span className="w-20 text-sm text-muted-foreground">
            {unit === 'set' ? 'Sets won' : 'Games won'}
          </span>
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
      )}
      <Button className="mt-3 h-14 rounded-2xl text-base" onClick={apply}>
        Apply correction
      </Button>
    </div>
  );
}
