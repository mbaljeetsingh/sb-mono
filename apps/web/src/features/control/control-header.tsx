import { Link } from '@tanstack/react-router';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { SyncStatusPill } from '@/components/sync-status-pill';
import { Button } from '@/components/ui/button';
import { useOnline } from '@/hooks/use-online';

// Holds nothing an operator could regret tapping a thumb-width from the score
// halves: back, the logo, sync and scorer state, and the ⋯ sheet.
export function ControlHeader({
  matchId,
  label,
  pendingCount,
  isScoringHere,
  onMore,
}: {
  matchId: string;
  label: string;
  pendingCount: number;
  isScoringHere: boolean;
  onMore: () => void;
}) {
  const isOnline = useOnline();
  return (
    <header className="flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-background/80 px-3 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to match"
          render={<Link to="/m/$id" params={{ id: matchId }} />}
        >
          <ArrowLeft />
        </Button>
        <AppLogo size="sm" />
      </div>
      <span className="hidden min-w-0 truncate text-[11px] font-semibold tracking-wider text-fg-muted uppercase sm:block">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <SyncStatusPill pending={pendingCount} isOnline={isOnline} />
        {isScoringHere && (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
            <span className="size-1.5 rounded-full bg-success" />
            {/* Room for the sync pill on a phone; the dot still says it. */}
            <span className={pendingCount > 0 ? 'sr-only sm:not-sr-only' : ''}>
              Scoring
            </span>
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Match events"
          onClick={onMore}
        >
          <MoreHorizontal />
        </Button>
      </div>
    </header>
  );
}
