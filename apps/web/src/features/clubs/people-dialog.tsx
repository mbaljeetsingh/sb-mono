import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RefreshCw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { clubJoinKeyQuery, resetClubJoinKey } from '@/data/club-members';
import type { Club } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { shareLink } from '@/features/match/share-link';
import { activePlayers } from '@/lib/club-players';
import { errorMessage } from '@/lib/errors';
import { clubJoinUrl } from './club-urls';
import { LinkedNames } from './linked-names';
import type { ClubLinks } from './use-club-links';

/**
 * The owner's People: the club's invite (its link with the join key, for
 * the group's chat; whoever opens it signs in and taps their name; a new
 * link replaces it when it reaches the wrong people). Below it, everyone
 * linked so far, each with their role (player or admin) and Unlink.
 */
export function PeopleDialog({
  club,
  clubLinks,
  open,
  onOpenChange,
}: {
  club: Club;
  clubLinks: ClubLinks;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const key = useQuery({ ...clubJoinKeyQuery(club.id), enabled: open });
  const [isConfirming, setConfirming] = useState(false);
  const [isResetting, setResetting] = useState(false);
  const url = key.data ? clubJoinUrl(club.id, key.data) : null;
  const active = activePlayers(club.players);
  const total = active.length;
  const linkedCount = clubLinks.links.filter((link) =>
    active.some((player) => player.id === link.playerId)
  ).length;

  const reset = async () => {
    setResetting(true);
    try {
      const next = await resetClubJoinKey(club.id);
      queryClient.setQueryData(queryKeys.clubs.joinKey(club.id), next);
      toast.success('New invite link made', {
        description: 'The old link no longer works.',
      });
      setConfirming(false);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't make a new link"));
    } finally {
      setResetting(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setConfirming(false);
        onOpenChange(next);
      }}
      dismissible={!isResetting}
      title="People"
      description="Send the invite link to the group: each player opens it, signs in and taps their name. Make someone an admin so they can start matches and add results too."
      className="sm:max-w-md"
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col overflow-y-auto px-6"
      footer={
        isConfirming ? (
          <>
            <Button
              variant="secondary"
              disabled={isResetting}
              onClick={() => setConfirming(false)}
            >
              Keep this link
            </Button>
            <Button
              variant="destructive"
              disabled={isResetting}
              onClick={() => void reset()}
            >
              {isResetting && <Loader2 className="animate-spin" />}
              Make a new link
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              disabled={!url}
              onClick={() => setConfirming(true)}
            >
              <RefreshCw />
              New link
            </Button>
            <Button
              disabled={!url}
              onClick={() => url && void shareLink(url, `Join ${club.name}`)}
            >
              <Share2 />
              Share invite
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {key.error ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorMessage(key.error, "Couldn't load the invite link.")}
            </AlertDescription>
          </Alert>
        ) : (
          <Input
            readOnly
            aria-label="Invite link"
            value={url ?? ''}
            placeholder="Making the link…"
            className="font-mono text-xs"
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
        {isConfirming ? (
          <p className="text-sm">
            The link you've shared stops working. Players who already linked
            their name stay linked.
          </p>
        ) : (
          <>
            <p className="text-sm text-fg-muted">
              {linkedCount} of {total}{' '}
              {total === 1 ? 'player has' : 'players have'} linked their name.
            </p>
            <p className="text-xs text-fg-muted">
              Anyone with this link can link a name nobody has linked yet. It
              doesn't let them change anything. If it reaches the wrong people,
              make a new link: the old one stops working.
            </p>
            <LinkedNames club={club} clubLinks={clubLinks} />
          </>
        )}
      </div>
    </ResponsiveDialog>
  );
}
