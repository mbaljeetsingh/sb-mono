import type { MatchSummary } from '@/lib/match-summary';
import { cn } from '@/lib/utils';

/** LIVE (pulsing) or FINAL chip with the scoreline beside it. */
export function MatchStatus({
  summary,
  className,
}: {
  summary: MatchSummary;
  className?: string;
}) {
  return (
    <span className={cn('flex shrink-0 items-center gap-2', className)}>
      {summary.status === 'live' ? (
        <span className="flex items-center gap-1.5 rounded-full bg-live-soft px-2 py-0.5 text-[10px] font-bold tracking-wider text-live">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-live opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-live" />
          </span>
          LIVE
        </span>
      ) : (
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold tracking-wider text-fg-muted">
          FINAL
        </span>
      )}
      {summary.scoreline && (
        <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
          {summary.scoreline}
        </span>
      )}
    </span>
  );
}
