import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { myMembershipsQuery } from '@/data/club-members';
import { myClubsQuery } from '@/data/clubs';
import { isOfflineUnloaded } from '@/data/query-client';
import { errorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/auth';
import { ClubCard } from './club-card';
import { NewClubDialog } from './new-club-dialog';
import { useRecentClubs } from './use-recent-clubs';

const playerCount = (count: number) =>
  `${count} ${count === 1 ? 'player' : 'players'}`;

/**
 * /clubs: the clubs you keep or linked your name in (signed in) and the ones
 * this device opened. Signed out it says what a club is; only an owner
 * needs an account.
 */
export function ClubsScreen() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const clubs = useQuery({ ...myClubsQuery(userId ?? ''), enabled: !!userId });
  const memberships = useQuery({
    ...myMembershipsQuery(userId ?? ''),
    enabled: !!userId,
  });
  const recent = useRecentClubs();
  const [isNewOpen, setNewOpen] = useState(false);
  const owned = clubs.data ?? [];
  const joined = (memberships.data ?? []).filter(
    (club) => !owned.some((mine) => mine.id === club.clubId)
  );
  const visited = recent.clubs.filter(
    (club) =>
      !owned.some((mine) => mine.id === club.id) &&
      !joined.some((member) => member.clubId === club.id)
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-10">
      <header className="flex items-start justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clubs</h1>
          <p className="mt-0.5 text-sm text-fg-muted">
            Your group's players, every result and a table.
          </p>
        </div>
        {userId && (
          <Button className="h-10 shrink-0" onClick={() => setNewOpen(true)}>
            <Plus />
            New club
          </Button>
        )}
      </header>

      {userId ? (
        <section aria-labelledby="your-clubs" className="flex flex-col gap-3">
          <h2 id="your-clubs" className="px-1 text-lg font-semibold">
            Your clubs
          </h2>
          {clubs.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {errorMessage(clubs.error, "Couldn't load your clubs.")}
              </AlertDescription>
            </Alert>
          )}
          {isOfflineUnloaded(clubs) && (
            <p className="rounded-2xl border border-dashed border-border-strong px-4 py-6 text-center text-sm text-fg-muted">
              You're offline. Your clubs show here when you're back online.
            </p>
          )}
          {clubs.isSuccess && owned.length === 0 && joined.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border-strong px-4 py-6 text-center text-sm text-fg-muted">
              No clubs yet. Make one for the group you play with, add the names,
              and share its link.
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {owned.map((club) => (
              <ClubCard
                key={club.id}
                clubId={club.id}
                name={club.name}
                sports={club.sports}
                detail={playerCount(
                  club.players.filter((p) => !p.isRemoved).length
                )}
              />
            ))}
            {joined.map((club) => (
              <ClubCard
                key={club.clubId}
                clubId={club.clubId}
                name={club.clubName}
                sports={club.sports}
                detail={[
                  club.role === 'admin' ? 'Admin' : null,
                  club.playerName ? `You're ${club.playerName}` : 'Joined',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))}
          </ul>
        </section>
      ) : (
        <SignedOutIntro />
      )}

      {visited.length > 0 && (
        <section
          aria-labelledby="visited-clubs"
          className="flex flex-col gap-3"
        >
          <h2 id="visited-clubs" className="px-1 text-lg font-semibold">
            Clubs you've visited
          </h2>
          <ul className="flex flex-col gap-2">
            {visited.map((club) => (
              <ClubCard
                key={club.id}
                clubId={club.id}
                name={club.name}
                detail="Opened on this device"
              />
            ))}
          </ul>
        </section>
      )}

      {userId && (
        <NewClubDialog
          ownerId={userId}
          open={isNewOpen}
          onOpenChange={setNewOpen}
        />
      )}
    </div>
  );
}

function SignedOutIntro() {
  return (
    <section className="flex flex-col items-start gap-4 rounded-3xl bg-card p-5">
      <span className="flex size-11 items-center justify-center rounded-2xl bg-brand/10 text-brand">
        <Users className="size-5" />
      </span>
      <div>
        <h2 className="text-lg font-semibold">Keep your group's results</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-muted">
          <li>One list of the people you play with</li>
          <li>Every result, typed in after the game or scored live</li>
          <li>A table for this week and all time, ready for WhatsApp</li>
        </ul>
        <p className="mt-3 text-sm text-fg-muted">
          The club's keeper signs in. Everyone else just opens the link.
        </p>
      </div>
      <Button
        className="h-10"
        render={<Link to="/auth/signin" search={{ redirect: '/clubs' }} />}
      >
        Sign in to create a club
      </Button>
    </section>
  );
}
