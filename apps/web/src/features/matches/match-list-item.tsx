import { SportIcon } from '@sb/themes-react';
import { seriesLabel } from '@sb/sync';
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
import type { MatchSummary } from '@/lib/match-summary';
import { formatRelativeTime } from '@/lib/relative-time';
import {
  type SportId,
  presetDisplayName,
  sportIdFromPreset,
} from '@/lib/sports';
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

/**
 * What the status slot shows. 0–0 is no result, so `ready` shows nothing,
 * except on air: a stream is showing this scoreboard, so it reads LIVE 0–0.
 */
const shownSummary = (
  summary: MatchSummary | undefined,
  isOnAir: boolean
): MatchSummary | null => {
  if (!summary) return null;
  if (summary.status !== 'ready') return summary;
  return isOnAir ? { status: 'live', scoreline: '0–0', winner: null } : null;
};

export function MatchListItem({
  match,
  summary,
  onAir,
  showOnAirName,
  now,
}: {
  match: MatchListRow;
  summary?: MatchSummary;
  /** Name of the permanent OBS URL showing this match, if any. */
  onAir: string | null;
  /** Name the stream in the badge; only useful with more than one. */
  showOnAirName: boolean;
  now: Date;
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
            <span className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-fg-muted">
              <span className="truncate">
                {presetDisplayName(match.sport_preset)}
              </span>
              {match.event_name && (
                <span className="truncate">· {match.event_name}</span>
              )}
              {match.court_label && (
                <span className="truncate">· {match.court_label}</span>
              )}
              <span className="shrink-0 whitespace-nowrap">
                · {formatRelativeTime(match.updated_at, now)}
              </span>
              {status && (
                <MatchStatus summary={status} className="ml-auto md:hidden" />
              )}
            </span>
          </span>
          {status && (
            <MatchStatus summary={status} className="hidden md:flex" />
          )}
        </Link>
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
          open={isDeleteOpen}
          onOpenChange={setIsDeleteOpen}
        />
      </div>
    </li>
  );
}
