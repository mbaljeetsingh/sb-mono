import type { SideId } from '@sb/engine';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Team-coloured marks shared by the net-split halves and the squash panels.

const fill = (side: SideId) =>
  side === 'A'
    ? 'bg-team-a text-team-a-foreground'
    : 'bg-team-b text-team-b-foreground';

export function PointChip({
  side,
  children,
}: {
  side: SideId;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase',
        fill(side)
      )}
    >
      {children}
    </span>
  );
}

export function ServePill({
  side,
  children,
}: {
  side: SideId;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex animate-in items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase duration-200 fade-in zoom-in-90',
        fill(side)
      )}
    >
      <span className="size-[5px] rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

export function GamePips({
  side,
  won,
  total,
}: {
  side: SideId;
  won: number;
  total: number;
}) {
  return (
    <span className="flex shrink-0 gap-1 pt-0.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          // Positional slots: the n-th pip is the n-th game.
          // biome-ignore lint/suspicious/noArrayIndexKey: positional slots
          key={i}
          className={cn(
            'size-[7px] rounded-full',
            i < won
              ? side === 'A'
                ? 'bg-team-a'
                : 'bg-team-b'
              : 'bg-foreground/25'
          )}
        />
      ))}
    </span>
  );
}
