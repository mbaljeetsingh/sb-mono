import { LoaderCircle } from 'lucide-react';
import type { PullToRefresh } from '@/hooks/use-pull-to-refresh';
import { PULL_THRESHOLD } from '@/lib/pull-to-refresh';
import { cn } from '@/lib/utils';

const REFRESHING_HEIGHT = 44;

/** The pull-to-refresh spinner: grows with the pull, spins while refreshing. */
export function PullIndicator({
  distance,
  isPulling,
  isRefreshing,
}: PullToRefresh) {
  const progress = Math.min(1, distance / PULL_THRESHOLD);
  return (
    <div
      className={cn(
        'flex items-center justify-center overflow-hidden',
        !isPulling && 'transition-[height] duration-200 ease-out'
      )}
      style={{ height: isRefreshing ? REFRESHING_HEIGHT : distance }}
    >
      <LoaderCircle
        aria-hidden="true"
        className={cn('size-5 text-fg-muted', isRefreshing && 'animate-spin')}
        style={
          isRefreshing
            ? undefined
            : { opacity: progress, transform: `rotate(${progress * 270}deg)` }
        }
      />
      <span role="status" className="sr-only">
        {isRefreshing ? 'Refreshing…' : ''}
      </span>
    </div>
  );
}
