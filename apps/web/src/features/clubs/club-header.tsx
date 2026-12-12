import { SportIcon } from '@sb/themes-react';
import { Link } from '@tanstack/react-router';
import { Pencil, Play, Plus, Share2, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Club } from '@/data/clubs';
import { shareLink } from '@/features/match/share-link';
import { activePlayers } from '@/lib/club-players';
import { clubUrl } from './club-urls';
import { SportChips } from './sport-chips';

/** The club's name and sports, and what the viewer can do from here: the
 *  owner and admins add results and start matches; the owner edits the club
 *  and opens People (the invite link, roles); everyone else shares the plain
 *  link. */
export function ClubHeader({
  club,
  role,
  hasTypeableSports,
  onAddResult,
  onEdit,
  onPeople,
}: {
  club: Club;
  role: 'owner' | 'admin' | null;
  /** Set-scored sports (tennis, padel) are scored live only. */
  hasTypeableSports: boolean;
  onAddResult: () => void;
  onEdit: () => void;
  onPeople: () => void;
}) {
  const count = activePlayers(club.players).length;
  const isOwner = role === 'owner';
  const canRun = role !== null;
  return (
    <header className="flex flex-col gap-4 px-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          {club.sports.length === 1 ? (
            <SportIcon sport={club.sports[0]!} className="size-6" />
          ) : (
            <Users className="size-6" />
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              <h1 className="truncate text-2xl font-bold tracking-tight">
                {club.name}
              </h1>
              {isOwner && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Edit club"
                  className="shrink-0 text-fg-muted"
                  onClick={onEdit}
                >
                  <Pencil />
                </Button>
              )}
            </div>
            <p className="truncate text-sm text-fg-muted">
              {count} {count === 1 ? 'player' : 'players'}
            </p>
          </div>
          <SportChips sports={club.sports} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canRun && hasTypeableSports && (
          <Button className="h-10" onClick={onAddResult}>
            <Plus />
            Add result
          </Button>
        )}
        {canRun && (
          <Button
            variant={hasTypeableSports ? 'secondary' : 'default'}
            className="h-10"
            render={<Link to="/new" search={{ club: club.id }} />}
          >
            <Play />
            Score live
          </Button>
        )}
        {isOwner ? (
          <Button variant="secondary" className="h-10" onClick={onPeople}>
            <UserPlus />
            People
          </Button>
        ) : (
          <Button
            variant="secondary"
            className="h-10"
            onClick={() => void shareLink(clubUrl(club.id), club.name)}
          >
            <Share2 />
            Share link
          </Button>
        )}
      </div>
    </header>
  );
}
