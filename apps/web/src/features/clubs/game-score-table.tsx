import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

// The score table Add result and a pairing's games share: the sides' names
// head two columns, a row per game under them, so it's clear whose score
// goes where. Boxes and figures sit in the same cells, so a row turning into
// boxes to be fixed doesn't move.

/** Game · side A · dash · side B · the row's action. */
export const SCORE_ROW =
  'grid min-h-14 grid-cols-[4rem_1fr_0.75rem_1fr_4.5rem] items-center gap-x-2';

export type ScoreDraft = { a: string; b: string };

/** The two sides' names over their columns; one line each player. */
export function ScoreHead({
  a,
  b,
}: {
  a: readonly string[];
  b: readonly string[];
}) {
  const side = (names: readonly string[]) => (
    <span className="flex min-w-0 flex-col items-center text-xs leading-snug font-semibold">
      {names.map((name, i) => (
        <span key={i} className="max-w-full truncate">
          {name}
        </span>
      ))}
    </span>
  );
  return (
    <div
      // Stays in view over a long list of games, at its own height.
      className={cn(
        SCORE_ROW,
        'sticky top-0 z-10 min-h-0 shrink-0 border-b border-border bg-popover px-1 pt-1 pb-2'
      )}
      aria-hidden
    >
      <span />
      {side(a)}
      <span />
      {side(b)}
      <span />
    </div>
  );
}

export function GameLabel({
  n,
  isCurrent,
}: {
  n: number;
  isCurrent?: boolean;
}) {
  return (
    <span
      className={cn('text-sm', isCurrent ? 'font-semibold' : 'text-fg-muted')}
    >
      Game {n}
    </span>
  );
}

const Dash = () => <span className="text-center text-fg-subtle">–</span>;

/** A saved game's score in the two columns, the winner's points green. */
export function ScoreFigures({ a, b }: { a: number; b: number }) {
  const figure = (value: number, other: number) => (
    <span
      className={cn(
        'text-center font-mono text-base font-semibold tabular-nums',
        value > other && 'text-success'
      )}
    >
      {value}
    </span>
  );
  return (
    <>
      {figure(a, b)}
      <Dash />
      {figure(b, a)}
    </>
  );
}

/** A game's two score boxes, named for the sides. */
export function ScoreInputs({
  n,
  names,
  draft,
  max,
  isBad,
  isPlain,
  disabled,
  autoFocus,
  firstRef,
  onChange,
  onEnter,
  onEscape,
}: {
  n: number;
  /** The sides, for the boxes' labels. */
  names: { a: string; b: string };
  draft: ScoreDraft;
  /** The highest score a game allows. */
  max: number;
  isBad?: boolean;
  /** A saved score: reads as figures (the winner's green) until tapped. */
  isPlain?: boolean;
  /** Locked while it saves. */
  disabled?: boolean;
  autoFocus?: boolean;
  firstRef?: React.Ref<HTMLInputElement>;
  onChange: (draft: ScoreDraft) => void;
  onEnter?: () => void;
  onEscape?: () => void;
}) {
  const other = (side: 'a' | 'b') => (side === 'a' ? 'b' : 'a');
  const isAhead = (side: 'a' | 'b') =>
    Number(draft[side]) > Number(draft[other(side)]);
  const box = (side: 'a' | 'b') => (
    <Input
      inputMode="numeric"
      pattern="[0-9]*"
      enterKeyHint={onEnter ? 'done' : 'next'}
      ref={side === 'a' ? firstRef : undefined}
      autoFocus={autoFocus && side === 'a'}
      aria-label={`Game ${n}, ${names[side]}`}
      value={draft[side]}
      disabled={disabled}
      aria-invalid={isBad || undefined}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
        if (digits && Number(digits) > max) return;
        onChange({ ...draft, [side]: digits });
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onEnter?.();
        if (event.key === 'Escape' && onEscape) {
          // Undo the change, not close the sheet.
          event.stopPropagation();
          onEscape();
        }
      }}
      className={cn(
        'h-10 text-center font-mono text-base',
        isPlain &&
          'border-transparent bg-transparent font-semibold shadow-none hover:bg-muted/60 focus-visible:bg-muted dark:bg-transparent',
        isPlain && isAhead(side) && 'text-success'
      )}
    />
  );
  return (
    <>
      {box('a')}
      <Dash />
      {box('b')}
    </>
  );
}
