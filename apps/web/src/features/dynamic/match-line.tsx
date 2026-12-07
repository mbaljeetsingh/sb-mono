import { getTheme } from '@sb/themes-react';
import type { MatchSummary } from '@/lib/match-summary';

/** Teams, live state and scoreline, and the overlay theme a match brings. */
export function MatchLine({
  teamA,
  teamB,
  summary,
  themeId,
}: {
  teamA: string | null;
  teamB: string | null;
  summary: MatchSummary | null;
  themeId: string | null;
}) {
  return (
    <span className="block min-w-0">
      <span className="flex items-center gap-2">
        <span className="truncate text-sm font-medium">
          {teamA?.trim() || 'Team A'} vs {teamB?.trim() || 'Team B'}
        </span>
        {summary?.status === 'live' && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-live-soft px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-live">
            <span className="size-1 rounded-full bg-live" />
            LIVE
          </span>
        )}
        {summary?.scoreline && (
          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
            {summary.scoreline}
          </span>
        )}
      </span>
      {/* The overlay inherits the match's theme, so binding can change the
          stream's look: show it before it happens on air. */}
      <span className="mt-0.5 block text-xs text-fg-muted">
        {getTheme(themeId, 'overlay').manifest.name} theme
      </span>
    </span>
  );
}
