import { useQuery } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { clubJoinCheckQuery } from '@/data/club-members';
import type { Club } from '@/data/clubs';
import { activePlayers } from '@/lib/club-players';
import { cn } from '@/lib/utils';
import type { ClubLinks } from './use-club-links';

/**
 * Where an invite link lands (`/c/{id}?join={key}`): sign in, then tap your
 * name. Works signed out every time: the confirmation email often opens in
 * another browser than the chat's, so the link may arrive there afresh.
 */
export function JoinClubDialog({
  club,
  joinKey,
  clubLinks,
  onClose,
}: {
  club: Club;
  joinKey: string;
  clubLinks: ClubLinks;
  onClose: () => void;
}) {
  const check = useQuery(clubJoinCheckQuery(club.id, joinKey));
  // Back here after signing in or up, key and all.
  const href = useRouterState({ select: (state) => state.location.href });
  const [picked, setPicked] = useState<string | null>(null);
  const { userId, me, byPlayer, isBusy } = clubLinks;
  const isOwner = !!userId && club.owner_id === userId;
  const free = activePlayers(club.players).filter((p) => !byPlayer.has(p.id));
  const myName = me && club.players.find((p) => p.id === me.playerId)?.name;

  const close = (open: boolean) => {
    if (!open && !isBusy) onClose();
  };

  if (check.isPending || (userId && clubLinks.isLoading)) {
    return (
      <ResponsiveDialog open onOpenChange={close} title={`Join ${club.name}`}>
        <div className="flex justify-center py-8">
          <Loader2 className="size-6 animate-spin text-fg-muted" />
        </div>
      </ResponsiveDialog>
    );
  }

  if (!check.data && !isOwner) {
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        title="This invite link doesn't work"
        description={`${club.name} has a newer invite link. Ask the club's owner for it. You can still see the club here.`}
        footer={<Button onClick={onClose}>OK</Button>}
      >
        {null}
      </ResponsiveDialog>
    );
  }

  if (!userId) {
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        title={`Join ${club.name}`}
        description="Link your name in the club to your account: your games and stats stay yours, on any device."
        footer={
          <>
            <Button
              variant="secondary"
              render={<Link to="/auth/signup" search={{ redirect: href }} />}
            >
              Create account
            </Button>
            <Button
              render={<Link to="/auth/signin" search={{ redirect: href }} />}
            >
              Sign in
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">
          Your account's name and photo show beside your name in the club.
          Linking doesn't let you change anything.
        </p>
      </ResponsiveDialog>
    );
  }

  if (me) {
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        title="You're in"
        description={`You're ${myName ?? 'linked'} in ${club.name}.`}
        footer={<Button onClick={onClose}>Done</Button>}
      >
        {null}
      </ResponsiveDialog>
    );
  }

  const pickedName = club.players.find((p) => p.id === picked)?.name;
  return (
    <ResponsiveDialog
      open
      onOpenChange={close}
      dismissible={!isBusy}
      title="Which one are you?"
      description={`Tap your name in ${club.name}.`}
      className="sm:max-w-md"
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col gap-3 overflow-y-auto px-6"
      footer={
        <Button
          disabled={!picked || isBusy}
          onClick={() => {
            if (!picked) return;
            void clubLinks
              .link(
                picked,
                isOwner ? null : joinKey,
                `You're ${pickedName ?? 'in'} in ${club.name}`
              )
              .then((isLinked) => {
                if (isLinked) onClose();
              });
          }}
        >
          {isBusy && <Loader2 className="animate-spin" />}
          {pickedName ? `I'm ${pickedName}` : 'This is me'}
        </Button>
      }
    >
      {free.length ? (
        <RadioGroup
          value={picked}
          onValueChange={(value: unknown) => setPicked(value as string)}
          aria-label="Your name"
          className="gap-2"
        >
          {free.map((player) => (
            <label
              key={player.id}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-3 text-sm font-medium transition',
                picked === player.id
                  ? 'border-primary bg-primary/5'
                  : 'hover:bg-muted/50'
              )}
            >
              <RadioGroupItem value={player.id} />
              {player.name}
            </label>
          ))}
        </RadioGroup>
      ) : (
        <p className="py-4 text-center text-sm text-fg-muted">
          Every name is linked already.
        </p>
      )}
      <p className="text-xs text-fg-muted">
        Not on the list? Ask the club's owner to add your name, then open the
        link again.
      </p>
    </ResponsiveDialog>
  );
}
