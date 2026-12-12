import { useQuery } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { Loader2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { clubJoinCheckQuery } from '@/data/club-members';
import type { Club } from '@/data/clubs';
import {
  activePlayerNamed,
  activePlayers,
  cleanPlayerName,
  suggestPlayerName,
} from '@/lib/club-players';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth';
import { JoinNewName } from './join-new-name';
import type { ClubLinks } from './use-club-links';

/**
 * Where an invite link lands (`/c/{id}?join={key}`): sign in, then tap your
 * name. Works signed out every time: the confirmation email often opens in
 * another browser than the chat's, so the link may arrive there afresh.
 * Already linked, it offers another name (a wrong pick is fixed here). Not
 * on the list, they join with their own name.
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
  const [isChoosing, setChoosing] = useState(false);
  // A name of their own, being typed (null: picking from the list).
  const [newName, setNewName] = useState<string | null>(null);
  const profile = useAuthStore((state) => state.profile);
  const email = useAuthStore((state) => state.user?.email);
  const { userId, me, byPlayer, isBusy } = clubLinks;
  const isOwner = !!userId && club.owner_id === userId;
  const names = activePlayers(club.players);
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

  // A failed check (no connection) isn't a dead link: keep the key and let
  // them try again.
  if (check.isError && !isOwner) {
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        title="Couldn't check the invite"
        description="Check your connection and try again."
        footer={
          <Button
            onClick={() => void check.refetch()}
            disabled={check.isFetching}
          >
            {check.isFetching && <Loader2 className="animate-spin" />}
            Try again
          </Button>
        }
      >
        {null}
      </ResponsiveDialog>
    );
  }

  if (check.data === false && !isOwner) {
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
          Your account's name and photo show beside your name in the club, and
          its owner sees the start of your email. Linking doesn't let you change
          anything.
        </p>
      </ResponsiveDialog>
    );
  }

  if (me && !isChoosing) {
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        title="You're in"
        description={`You're ${myName ?? 'linked'} in ${club.name}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setChoosing(true)}>
              Choose another name
            </Button>
            <Button onClick={onClose}>Done</Button>
          </>
        }
      >
        {null}
      </ResponsiveDialog>
    );
  }

  if (newName !== null) {
    const clean = cleanPlayerName(newName);
    const isTaken = !!activePlayerNamed(club.players, clean);
    return (
      <ResponsiveDialog
        open
        onOpenChange={close}
        dismissible={!isBusy}
        title="Join as a new player"
        description={`Add your name to ${club.name}. Your account's name and photo show beside it; the club's owner also sees the start of your email.`}
        className="sm:max-w-md"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => setNewName(null)}
            >
              Back to the list
            </Button>
            <Button
              disabled={!clean || isTaken || isBusy}
              onClick={() => {
                void clubLinks
                  .joinAsNew(
                    clean,
                    isOwner ? null : joinKey,
                    `You're ${clean} in ${club.name}`
                  )
                  .then((isJoined) => {
                    if (isJoined) onClose();
                  });
              }}
            >
              {isBusy && <Loader2 className="animate-spin" />}
              {clean ? `Join as ${clean}` : 'Join'}
            </Button>
          </>
        }
      >
        <JoinNewName
          name={newName}
          players={club.players}
          byPlayer={byPlayer}
          onNameChange={setNewName}
          onPickExisting={(playerId) => {
            setNewName(null);
            setPicked(playerId);
          }}
        />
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
      description={`Tap your name in ${club.name}. Your account's name and photo show beside it; the club's owner also sees the start of your email.`}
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
      {names.length ? (
        <RadioGroup
          value={picked}
          onValueChange={(value: unknown) => setPicked(value as string)}
          aria-label="Your name"
          className="gap-2"
        >
          {names.map((player) => {
            const link = byPlayer.get(player.id);
            return (
              <label
                key={player.id}
                className={cn(
                  'flex items-center gap-3 rounded-xl border border-border px-3 py-3 text-sm font-medium transition',
                  link
                    ? 'cursor-not-allowed text-fg-muted'
                    : 'cursor-pointer hover:bg-muted/50',
                  picked === player.id && 'border-primary bg-primary/5'
                )}
              >
                <RadioGroupItem value={player.id} disabled={!!link} />
                <span className="min-w-0 flex-1 truncate">{player.name}</span>
                {link && (
                  <Badge variant="secondary">
                    {link.isMe ? 'You now' : 'Linked'}
                  </Badge>
                )}
              </label>
            );
          })}
        </RadioGroup>
      ) : (
        <p className="py-4 text-center text-sm text-fg-muted">
          The club has no names yet.
        </p>
      )}
      <Button
        variant="outline"
        disabled={isBusy}
        onClick={() => {
          setPicked(null);
          setNewName(suggestPlayerName(profile?.display_name, email));
        }}
      >
        <UserPlus />
        Not on the list? Join as a new player
      </Button>
      <p className="text-xs text-fg-muted">
        Someone else has linked your name? Ask the club's owner to unlink it.
      </p>
    </ResponsiveDialog>
  );
}
