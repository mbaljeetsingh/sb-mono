import type { MatchEvent } from '@sb/sync';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { intervalSecondsLeft } from './control-derive';

// Counts down the 60 s mid-game interval umpires run to. Display only, and its
// own component so the per-second tick re-renders only this badge.
export function IntervalBadge({ events }: { events: readonly MatchEvent[] }) {
  const now = useNow(1000);
  const left = intervalSecondsLeft(events, now.getTime());
  const isOver = left !== null && left <= 0;
  const clock =
    left !== null && left > 0
      ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
      : '';
  return (
    <span
      className={cn(
        'rounded-sm px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase tabular-nums',
        isOver ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'
      )}
    >
      {isOver ? 'Interval over' : `Interval${clock}`}
    </span>
  );
}
