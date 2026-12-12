import { cn } from '@/lib/utils';

// The leaderboard's marks, shared with a player's sheet: the rank (a medal
// for the top three) and the form, as W and L.

/** Gold, silver and bronze for the top three; a plain number after. */
const MEDAL_CLASSES: Record<number, string> = {
  1: 'bg-yellow-400/20 text-yellow-700 dark:text-yellow-300',
  2: 'bg-zinc-400/25 text-zinc-600 dark:text-zinc-200',
  3: 'bg-orange-700/20 text-orange-800 dark:text-orange-300',
};

export function RankMark({ rank }: { rank: number }) {
  const medal = MEDAL_CLASSES[rank];
  return (
    <span
      className={cn(
        'inline-flex size-6 items-center justify-center rounded-full font-mono text-xs',
        medal ? cn('font-bold', medal) : 'text-fg-muted'
      )}
    >
      {rank}
    </span>
  );
}

/** A move in rank: ▲2 or ▼1; nothing for a player in the same place or
 *  new that day. */
export function RankMove({ move }: { move: number | undefined }) {
  if (!move) return null;
  const isUp = move > 0;
  return (
    <span
      className={cn(
        'shrink-0 font-mono text-[10px] font-bold',
        isUp ? 'text-success' : 'text-destructive'
      )}
      aria-label={`${isUp ? 'Up' : 'Down'} ${Math.abs(move)}`}
    >
      {isUp ? '▲' : '▼'}
      {Math.abs(move)}
    </span>
  );
}

/** sm: plain letters for the table's narrow column; md: chips. */
const FORM_SIZES = {
  sm: {
    row: 'gap-0.5',
    mark: 'w-[1.2ch] text-[13px]',
    won: 'text-success',
    lost: 'text-fg-muted/70',
  },
  md: {
    row: 'grid grid-cols-10 gap-1',
    mark: 'h-7 rounded-md text-xs',
    won: 'bg-success/15 text-success',
    lost: 'bg-muted text-fg-muted',
  },
};

/** A player's last games as W and L, oldest first, so the run they're on
 *  reads at the right end. Letter and colour both say it. md fills the
 *  width with ten slots, empty ones first while there are fewer games. */
export function FormLetters({
  form,
  size = 'sm',
}: {
  form: readonly boolean[];
  size?: keyof typeof FORM_SIZES;
}) {
  const style = FORM_SIZES[size];
  const empty = size === 'md' ? Math.max(0, 10 - form.length) : 0;
  return (
    <span
      className={cn(
        'font-mono font-semibold',
        size === 'md' ? 'w-full' : 'flex items-center',
        style.row
      )}
      aria-label={`Last ${form.length}: ${form.map((won) => (won ? 'won' : 'lost')).join(', ')}`}
    >
      {Array.from({ length: empty }, (_, index) => (
        <span
          // Index as key: positions in a short fixed run
          key={`empty-${index}`}
          aria-hidden
          className={cn(style.mark, 'border border-dashed border-border')}
        />
      ))}
      {form.map((won, index) => (
        <span
          // Index as key: positions in a short fixed run
          key={index}
          aria-hidden
          className={cn(
            'inline-flex items-center justify-center',
            style.mark,
            won ? style.won : style.lost
          )}
        >
          {won ? 'W' : 'L'}
        </span>
      ))}
    </span>
  );
}
