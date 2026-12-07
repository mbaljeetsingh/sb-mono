import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { recentMatchQuery } from '@/data/recent-match';
import type { MatchStatus } from '@/lib/match-summary';
import { useAuthStore } from '@/stores/auth';

// Three cases, not two: a match created but never scored is "Ready", not an
// invitation to continue something that hasn't started.
const LABELS: Record<MatchStatus, string> = {
  final: 'Last match',
  live: 'Continue scoring',
  ready: 'Ready to score',
};

/**
 * Shortcut back into the most recent match, the likeliest destination for a
 * returning scorer. Renders only once resolved, so it never flashes a
 * placeholder.
 */
export function RecentMatchCard() {
  const isReady = useAuthStore((state) => state.status === 'ready');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const { data: match } = useQuery({
    ...recentMatchQuery(userId),
    enabled: isReady,
  });
  if (!match) return null;

  const teams = `${match.team_name_a?.trim() || 'Team A'} vs ${match.team_name_b?.trim() || 'Team B'}`;
  const summary = match.summary;
  return (
    <Link
      to="/m/$id"
      params={{ id: match.id }}
      className="mt-8 flex w-full max-w-sm items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-left transition hover:border-border-strong"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wider text-fg-subtle uppercase">
          {LABELS[summary?.status ?? 'ready']}
        </p>
        <div className="mt-0.5 flex items-center gap-2">
          <span className="truncate text-sm font-medium">{teams}</span>
          {summary?.status === 'live' && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-live-soft px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-live">
              <span className="size-1 rounded-full bg-live" />
              LIVE
            </span>
          )}
          {summary?.scoreline && (
            <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
              {summary.scoreline}
            </span>
          )}
        </div>
      </div>
      <ArrowRight className="size-4 shrink-0 text-fg-muted" />
    </Link>
  );
}
