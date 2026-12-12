import { Link2Off, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/user-avatar';
import type { ClubLink } from '@/data/club-members';

/**
 * Whose account a club name is linked to, on the player's sheet. The owner
 * or the player unlinks it; the owner links their own name here (everyone
 * else uses the invite link).
 */
export function PlayerLinkRow({
  link,
  canUnlink,
  canClaim,
  isBusy,
  onUnlink,
  onClaim,
}: {
  link: ClubLink | undefined;
  canUnlink: boolean;
  canClaim: boolean;
  isBusy: boolean;
  onUnlink: () => void;
  onClaim: () => void;
}) {
  if (!link && !canClaim) return null;
  if (!link) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-3 py-2.5">
        <span className="text-sm text-fg-muted">
          Is this you? Link the name to your account.
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={isBusy}
          onClick={onClaim}
        >
          <UserCheck />
          This is me
        </Button>
      </div>
    );
  }
  const who = link.isMe ? 'You' : (link.displayName ?? 'An account');
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted/60 px-3 py-2.5">
      <UserAvatar name={link.displayName} src={link.avatarUrl} size="sm" />
      <span className="min-w-0 flex-1 truncate text-sm">
        <span className="text-fg-muted">Linked to </span>
        <span className="font-medium">{who}</span>
        {!link.isMe && link.emailHint && (
          <span className="text-fg-muted"> · {link.emailHint}</span>
        )}
      </span>
      {canUnlink && (
        <Button
          size="sm"
          variant="ghost"
          disabled={isBusy}
          onClick={onUnlink}
          className="shrink-0 text-fg-muted"
        >
          <Link2Off />
          Unlink
        </Button>
      )}
    </div>
  );
}
