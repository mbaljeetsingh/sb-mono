import type { MatchSummary } from '@sb/engine';
import { formatRelativeTime, sportIdFromPreset, sportLabel } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { MoreVertical, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ClubMatch } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { DeleteMatchDialog } from '@/features/match/delete-match-dialog';
import { cn } from '@/lib/utils';

export const teamName = (match: ClubMatch, side: 'A' | 'B') =>
  (side === 'A' ? match.team_name_a : match.team_name_b)?.trim() ||
  `Team ${side}`;

export const playedAt = (match: ClubMatch) =>
  match.ended_at ?? match.updated_at;

/**
 * The second line of a result: the sport (in a club playing more than one),
 * each game's score as a pill (side A first), and when. Games, never totals:
 * a list mixing points (21–15) with games won (2–1) reads both as scores.
 */
export function GameLine({
  sport,
  games,
  fallback,
  when,
}: {
  sport?: string;
  games: readonly { a: number; b: number }[];
  /** Shown when no game finished (a walkover). */
  fallback?: string | null;
  when: string;
}) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-fg-muted">
      {sport && <span className="mr-1">{sport}</span>}
      {games.map((g, index) => (
        <Badge key={index} variant="secondary" className="font-mono">
          {g.a}–{g.b}
        </Badge>
      ))}
      {!games.length && fallback && (
        <Badge variant="secondary" className="font-mono">
          {fallback}
        </Badge>
      )}
      <span className="ml-1">{when}</span>
    </span>
  );
}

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
  onAddGame,
  onEditScore,
  hasSport,
  now,
}: {
  clubId: string;
  match: ClubMatch;
  summary: MatchSummary | undefined;
  isOwner: boolean;
  /** More games with these players, on the same day. */
  onAddGame?: () => void;
  /** Fix its score (a typed one). */
  onEditScore?: () => void;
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
        state={{ fromClub: clubId }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm">
            {side('A')}
            <span className="text-fg-subtle"> v </span>
            {side('B')}
          </span>
          <GameLine
            sport={
              hasSport
                ? sportLabel(sportIdFromPreset(match.sport_preset))
                : undefined
            }
            games={summary?.games ?? []}
            fallback={summary?.scoreline}
            when={formatRelativeTime(playedAt(match), now)}
          />
        </span>
      </Link>
      {isOwner && (
        <>
          {/* As History's rows: a menu, so a mis-tap never starts a delete. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Result actions"
                  className="text-fg-muted"
                />
              }
            >
              <MoreVertical />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {onAddGame && (
                <DropdownMenuItem onSelect={onAddGame}>
                  <Plus />
                  Add games
                </DropdownMenuItem>
              )}
              {onEditScore && (
                <DropdownMenuItem onSelect={onEditScore}>
                  <Pencil />
                  Edit score
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeleteOpen(true)}
              >
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
