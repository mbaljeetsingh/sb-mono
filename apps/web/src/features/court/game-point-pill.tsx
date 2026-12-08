import type { SideId } from '@sb/engine';
import { Flag } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Game point takes the colour of the team that holds it, plus a flag and the
// team's name, so it never rests on hue alone.

export function GamePointPill({
  side,
  children,
  className,
}: {
  side: SideId;
  /** The words: "Game point, Arjun / Ravi". */
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold whitespace-nowrap',
        side === 'A'
          ? 'bg-team-a-fill text-team-a-fill-foreground'
          : 'bg-team-b-fill text-team-b-fill-foreground',
        className
      )}
    >
      <Flag className="size-4" aria-hidden="true" />
      {children}
    </span>
  );
}
