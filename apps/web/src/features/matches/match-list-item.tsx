import { SportIcon } from '@sb/themes-react';
import { formatRelativeTime, seriesLabel } from '@sb/sync';
import { Link } from '@tanstack/react-router';
import { MoreVertical, Radio, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { MatchListRow } from '@/data/matches';
import { DeleteMatchDialog } from '@/features/match/delete-match-dialog';
import { type MatchSummary, shownSummary } from '@sb/engine';
import { type SportId, presetDisplayName, sportIdFromPreset } from '@sb/sync';
import { cn } from '@/lib/utils';
import { MatchStatus } from './match-status';

// The sport's accent, not its court surface: the mat colour is too dark to
// read as a foreground.
const SPORT_CHIP: Record<SportId, string> = {
  badminton: 'bg-court-badminton-accent/12 text-court-badminton-accent',
  'table-tennis':
    'bg-court-tabletennis-accent/12 text-court-tabletennis-accent',
  tennis: 'bg-court-tennis-accent/12 text-court-tennis-accent',
  pickleball: 'bg-court-pickleball-accent/12 text-court-pickleball-accent',
  padel: 'bg-court-padel-accent/12 text-court-padel-accent',
  squash: 'bg-court-squash-accent/12 text-court-squash-accent',
};

export function MatchListItem({
  match,
  clubName,
  summary,
  isQueued = false,
  onAir,
  showOnAirName,
  now,
  canDelete = true,
}: {
  match: MatchListRow;
  /** The club it was played in, if any. */
  clubName?: string | null;
  summary?: MatchSummary;
  /** Started offline and still waiting on this device for a connection. */
  isQueued?: boolean;
  /** Name of the permanent OBS URL showing this match, if any. */
  onAir: string | null;
  /** Name the stream in the badge; only useful with more than one. */
  showOnAirName: boolean;
  now: Date;
  /** Off for a club match the account only plays in: the club's owner and
   *  admins delete those. */
  canDelete?: boolean;
}) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const sport = sportIdFromPreset(match.sport_preset);
  const nameA = match.team_name_a?.trim() || 'Team A';
  const nameB = match.team_name_b?.trim() || 'Team B';
  const status = shownSummary(summary, onAir !== null);
  const winner = summary?.status === 'final' ? summary.winner : null;
  // The loser recedes: weight alone is too small a step to scan a list by.
  const sideClass = (side: 'A' | 'B') =>
    winner && (side === winner ? 'font-semibold' : 'font-normal text-fg-muted');
  const trophy = (
    <Trophy className="mr-1 inline size-3.5 -translate-y-px text-success" />
  );

  return (
    <li className="rounded-lg border border-border bg-surface transition hover:border-border-strong">
      <div className="flex items-center gap-2 pr-2">
        <Link
          to="/m/$id"
          params={{ id: match.id }}
          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3"
        >
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg',
              SPORT_CHIP[sport]
            )}
          >
            <SportIcon sport={sport} className="size-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              {/* Wraps on phones: truncating dropped the opponent entirely. */}
              <span className="text-[15px] font-medium md:truncate">
                {winner === 'A' && trophy}
                <span className={cn(sideClass('A'))}>{nameA}</span>
                <span className="font-normal text-fg-subtle"> vs </span>
                {winner === 'B' && trophy}
                <span className={cn(sideClass('B'))}>{nameB}</span>
              </span>
              {match.gamesToWin > 1 && (
                <span className="shrink-0 rounded-sm bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-brand">
                  {seriesLabel(match.gamesToWin)}
                </span>
              )}
              {onAir && (
                <span
                  title={`Showing on ${onAir}`}
                  className="flex shrink-0 items-center gap-1 rounded-sm bg-brand px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-brand-foreground"
                >
                  <Radio className="size-3" />
                  ON AIR
                  {showOnAirName && (
                    <span className="max-w-24 truncate font-semibold">
                      · {onAir}
                    </span>
                  )}
                </span>
              )}
            </span>
            <span className="mt-0.5 block truncate text-xs text-fg-muted">
              {/* Date first: it's what a history list is scanned by, so it
                  is the last thing to truncate. */}
              {[
                formatRelativeTime(match.updated_at, now),
                isQueued ? 'Not synced yet' : null,
                clubName,
                presetDisplayName(match.sport_preset),
                match.event_name,
                match.court_label,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {/* Phones get the status on its own line so it never squeezes
                the names or the format out. */}
            {status && (
              <MatchStatus summary={status} className="mt-1.5 md:hidden" />
            )}
          </span>
          {status && (
            <MatchStatus summary={status} className="hidden md:flex" />
          )}
        </Link>
        {canDelete && (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Match actions"
                  />
                }
              >
                <MoreVertical />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setIsDeleteOpen(true)}
                >
                  <Trash2 />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DeleteMatchDialog
              matchId={match.id}
              matchLabel={`${nameA} vs ${nameB}`}
              clubName={clubName}
              open={isDeleteOpen}
              onOpenChange={setIsDeleteOpen}
            />
          </>
        )}
      </div>
    </li>
  );
}
