import { Link2Off } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/user-avatar';
import type { Club } from '@/data/clubs';
import type { ClubLinks } from './use-club-links';

/**
 * Every name linked to an account, for the owner to unlink: a wrong pick,
 * or a name with no games yet (it isn't on the table to open from there).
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
              <Button
                size="sm"
                variant="ghost"
                disabled={clubLinks.isBusy}
                onClick={() =>
                  void clubLinks.unlink(link.playerId, `${name} is unlinked`)
                }
                className="shrink-0 text-fg-muted"
              >
                <Link2Off />
                Unlink
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
