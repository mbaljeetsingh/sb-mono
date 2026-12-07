import { getTheme } from '@sb/themes-react';
import type { MatchSummary } from '@/lib/match-summary';

/** Teams in their colours, live state and scoreline, and the overlay theme
 *  the match brings on air. */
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
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="min-w-0 truncate text-[15px] font-semibold">
          <span className="text-team-a-text">{teamA?.trim() || 'Team A'}</span>
          <span className="text-fg-muted"> v </span>
          <span className="text-team-b-text">{teamB?.trim() || 'Team B'}</span>
        </span>
        {summary?.scoreline && (
          <span className="shrink-0 text-sm font-semibold tabular-nums">
            {summary.scoreline}
          </span>
        )}
      </span>
      {/* The overlay inherits the match's theme, so binding can change the
          stream's look: show it before it happens on air. */}
      <span className="mt-0.5 block text-xs text-fg-muted">
        {summary?.status === 'live' ? 'In play, ' : ''}
        {getTheme(themeId, 'overlay').manifest.name} overlay
      </span>
    </span>
  );
}
