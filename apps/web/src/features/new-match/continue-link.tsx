import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { recentMatchQuery } from '@/data/recent-match';
import { useAuthStore } from '@/stores/auth';

/**
 * Back into the latest match while it's still on: the likeliest place a
 * returning scorer wants to go. Finished matches are in History. Renders only
 * once resolved, so it never flashes a placeholder.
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
  return (
    <Link
      to="/m/$id"
      params={{ id: match.id }}
      className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-muted px-3 text-sm font-medium transition-colors hover:bg-muted/80"
    >
      {status === 'live' && (
        <span
          className="size-2 shrink-0 rounded-full bg-live"
          aria-hidden="true"
        />
      )}
      <span className="shrink-0 text-muted-foreground">
        {status === 'live' ? 'Continue' : 'Ready'}
      </span>
      <span className="min-w-0 flex-1 truncate">{teams}</span>
      {match.summary?.scoreline && (
        <span className="shrink-0 font-semibold tabular-nums">
          {match.summary.scoreline}
        </span>
      )}
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
