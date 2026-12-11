import type { MatchSummary } from '@sb/engine';
import { formatRelativeTime, sportIdFromPreset, sportLabel } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ClubMatch } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { DeleteMatchDialog } from '@/features/match/delete-match-dialog';
import { cn } from '@/lib/utils';

export const teamName = (match: ClubMatch, side: 'A' | 'B') =>
  (side === 'A' ? match.team_name_a : match.team_name_b)?.trim() ||
  `Team ${side}`;

export const playedAt = (match: ClubMatch) =>
  match.ended_at ?? match.updated_at;

/** A side's names: bold with a trophy when it won, muted when it lost. */
export function SideName({
  name,
  winner,
  side,
}: {
  name: string;
  winner: 'A' | 'B' | null;
  side: 'A' | 'B';
}) {
  return (
    <span
      className={cn(
        winner && (winner === side ? 'font-semibold' : 'text-fg-muted')
      )}
    >
      {winner === side && (
        <Trophy className="mr-1 inline size-3.5 -translate-y-px text-success" />
      )}
      {name}
    </span>
  );
}

export function ResultRow({
  clubId,
  match,
  summary,
  isOwner,
  hasSport,
  now,
}: {
  clubId: string;
  match: ClubMatch;
  summary: MatchSummary | undefined;
  isOwner: boolean;
  /** Name the sport on the row. */
  hasSport: boolean;
  now: Date;
}) {
  const queryClient = useQueryClient();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const winner = summary?.status === 'final' ? summary.winner : null;
  const side = (s: 'A' | 'B') => (
    <SideName name={teamName(match, s)} winner={winner} side={s} />
  );
  return (
    <li className="flex items-center gap-2 py-1">
      <Link
        to="/m/$id"
        params={{ id: match.id }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm">
            {side('A')}
            <span className="text-fg-subtle"> v </span>
            {side('B')}
          </span>
          <span className="block text-xs text-fg-muted">
            {hasSport &&
              `${sportLabel(sportIdFromPreset(match.sport_preset))} · `}
            {formatRelativeTime(playedAt(match), now)}
          </span>
        </span>
        <span className="shrink-0 font-mono text-sm font-semibold">
          {summary?.scoreline}
        </span>
      </Link>
      {isOwner && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Delete result"
            className="text-fg-muted"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
          </Button>
          <DeleteMatchDialog
            matchId={match.id}
            matchLabel={`${teamName(match, 'A')} vs ${teamName(match, 'B')}`}
            open={isDeleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={() =>
              void queryClient.invalidateQueries({
                queryKey: queryKeys.clubs.matches(clubId),
              })
            }
          />
        </>
      )}
    </li>
  );
}
