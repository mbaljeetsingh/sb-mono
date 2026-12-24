import {
  type CorrectedScore,
  type CorrectionCells,
  correctionCells,
  correctionFrom,
  type RacquetConfig,
  type RacquetState,
} from '@sb/engine';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FloorSheet } from './floor-sheet';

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
  state: RacquetState;
  config: RacquetConfig;
  /** "game", or "set" under tennis scoring where each row is a set. */
  unit: string;
  names: { a: string; b: string };
  onApply: (score: CorrectedScore) => void;
};

// Recorded as one score.correct event. Seeded from the score when it opens.
function CorrectionForm({
  state,
  config,
  unit,
  names,
  onApply,
}: CorrectionFormProps) {
  const [rows, setRows] = useState(() => correctionCells(state.games));
  const [typedWon, setTypedWon] = useState<CorrectionCells | null>(null);
  const score = correctionFrom(state, config, rows, typedWon);
  // The games won follow the scores, until they're typed themselves.
  const won = typedWon ?? {
    a: String(score.gamesWon.a),
    b: String(score.gamesWon.b),
  };
  const setCell = (i: number, side: 'a' | 'b', value: string) =>
    setRows((current) =>
      current.map((row, j) => (j === i ? { ...row, [side]: value } : row))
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
        // Index as key: rows are positional games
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
      {config.gamesToWin > 1 && (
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
              max={config.gamesToWin}
              value={won[side]}
              onChange={(e) => setTypedWon({ ...won, [side]: e.target.value })}
              className={input(side)}
            />
          ))}
        </div>
      )}
      <Button
        className="mt-3 h-14 rounded-2xl text-base"
        onClick={() => onApply(score)}
      >
        Apply correction
      </Button>
    </div>
  );
}
