import { ChevronDown, Link2Off, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserAvatar } from '@/components/user-avatar';
import type { ClubLink, ClubRole } from '@/data/club-members';
import type { Club } from '@/data/clubs';
import type { ClubLinks } from './use-club-links';

const ROLE_LABEL: Record<ClubRole, string> = {
  admin: 'Admin',
  player: 'Player',
};

/**
 * Everyone linked to a name, for the owner: each one's role (an admin starts
 * matches, adds and fixes results, adds names) and Unlink, for a wrong pick or
 * a name with no games yet (it isn't on the table to open from there).
 */
export function LinkedNames({
  club,
  clubLinks,
}: {
  club: Club;
  clubLinks: ClubLinks;
}) {
  const players = new Map(club.players.map((player) => [player.id, player]));
  const rows = clubLinks.links
    .map((link) => ({ link, player: players.get(link.playerId) }))
    .sort((a, b) => (a.player?.name ?? '').localeCompare(b.player?.name ?? ''));
  if (!rows.length) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold">Linked names</h3>
      <ul className="flex flex-col divide-y divide-border">
        {rows.map(({ link, player }) => {
          const name = player?.name ?? 'A name no longer in the club';
          return (
            <li key={link.playerId} className="flex items-center gap-3 py-2">
              <UserAvatar
                name={link.displayName}
                src={link.avatarUrl}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {name}
                  {player?.isRemoved && (
                    <span className="font-normal text-fg-muted">
                      {' '}
                      (removed)
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-fg-muted">
                  {link.isMe ? 'You' : (link.displayName ?? 'No account name')}
                  {!link.isMe && link.emailHint && ` · ${link.emailHint}`}
                </p>
              </div>
              {link.isOwner ? (
                <span className="shrink-0 px-2 text-sm text-fg-muted">
                  Owner
                </span>
              ) : (
                <PersonMenu link={link} name={name} clubLinks={clubLinks} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A linked person's role, and Unlink. */
function PersonMenu({
  link,
  name,
  clubLinks,
}: {
  link: ClubLink;
  name: string;
  clubLinks: ClubLinks;
}) {
  const other: ClubRole = link.role === 'admin' ? 'player' : 'admin';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            disabled={clubLinks.isBusy}
            aria-label={`${name}: ${ROLE_LABEL[link.role]}`}
            className="shrink-0"
          />
        }
      >
        {ROLE_LABEL[link.role]}
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem
          onClick={() =>
            void clubLinks.setRole(
              link.playerId,
              other,
              other === 'admin'
                ? `${name} is an admin`
                : `${name} is a player again`
            )
          }
        >
          {other === 'admin' ? <ShieldCheck /> : <User />}
          <div className="flex flex-col">
            <span>{other === 'admin' ? 'Make admin' : 'Make player'}</span>
            <span className="text-xs text-fg-muted">
              {other === 'admin'
                ? 'Starts matches, adds and fixes results'
                : 'Sees the club, links their own name'}
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() =>
            void clubLinks.unlink(link.playerId, `${name} is unlinked`)
          }
        >
          <Link2Off />
          Unlink
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
