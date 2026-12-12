import { cn } from '@/lib/utils';

// The leaderboard's marks, shared with a player's sheet: the rank (a medal
// for the top three) and the form dots.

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

const DOT_SIZES = {
  sm: { row: 'gap-[3px]', dot: 'size-2' },
  md: { row: 'gap-1.5', dot: 'size-3' },
};

/** A player's last games as dots, oldest first: filled for a win. */
export function FormDots({
  form,
  size = 'sm',
}: {
  form: readonly boolean[];
  size?: keyof typeof DOT_SIZES;
}) {
  return (
    <span
      className={cn('flex items-center', DOT_SIZES[size].row)}
      aria-label={`Last ${form.length}: ${form.map((won) => (won ? 'won' : 'lost')).join(', ')}`}
    >
      {form.map((won, index) => (
        <span
          // Index as key: positions in a short fixed run
          key={index}
          className={cn(
            'rounded-full',
            DOT_SIZES[size].dot,
            won ? 'bg-success' : 'bg-fg-muted/30'
          )}
        />
      ))}
    </span>
  );
}
