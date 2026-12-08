import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { recentMatchQuery } from '@/data/recent-match';
import { useAuthStore } from '@/stores/auth';

/**
 * Back into the latest match while it's still on: the likeliest place a
 * returning scorer wants to go. Finished matches are in History. Labelled as
 * the last match, so it never reads as a summary of the court being set up.
 * Renders only once resolved, so it never flashes a placeholder.
 */
export function ContinueLink() {
  const isReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const { data: match } = useQuery({
    ...recentMatchQuery(userId),
    enabled: isReady,
  });
  const status = match?.summary?.status ?? 'ready';
  if (!match || status === 'final') return null;

  const teams = `${match.team_name_a?.trim() || 'Team A'} v ${match.team_name_b?.trim() || 'Team B'}`;
  const isLive = status === 'live';
  return (
    <Link
      to="/m/$id"
      params={{ id: match.id }}
      className="flex shrink-0 items-center gap-3 rounded-xl bg-muted px-3 py-2 text-sm transition-colors hover:bg-muted/80"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {isLive && (
            <span
              className="size-1.5 shrink-0 rounded-full bg-live"
              aria-hidden="true"
            />
          )}
          {isLive ? 'Last match · live' : 'Last match · not started'}
        </span>
        <span className="block truncate font-medium">{teams}</span>
      </span>
      {match.summary?.scoreline && (
        <span className="shrink-0 font-semibold tabular-nums">
          {match.summary.scoreline}
        </span>
      )}
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
