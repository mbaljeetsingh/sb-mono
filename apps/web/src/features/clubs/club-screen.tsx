import { useNow } from '@sb/app';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusScreen } from '@/components/status-screen';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { type Club, type ClubMatch, clubQuery } from '@/data/clubs';
import { isOfflineUnloaded } from '@/data/query-client';
import { latestPlayed } from '@/lib/club-players';
import { typeableSports } from '@/lib/club-sports';
import { periodStart } from '@/lib/club-table';
import { errorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/auth';
import { AddResultDialog } from './add-result-dialog';
import { ClubHeader } from './club-header';
import { ClubResults, LiveNow, pairingByKey } from './club-results';
import { ClubTableCard } from './club-table-card';
import type { ClubView, SetClubView } from './club-view';
import { EditClubDialog } from './edit-club-dialog';
import { PeopleDialog } from './people-dialog';
import { JoinClubDialog } from './join-club-dialog';
import { PairingGamesDialog } from './pairing-games-dialog';
import { playedAt } from './result-row';
import { useClubLinks } from './use-club-links';
import { useClubMatches } from './use-club-matches';
import { useRecentClubs } from './use-recent-clubs';

/** /c/$id: anyone with the link sees the table and results; the owner and
 *  the club's admins add results and start matches here, and the owner
 *  manages the club and its people. */
export function ClubScreen({
  clubId,
  view,
  onView,
}: {
  clubId: string;
  view: ClubView;
  onView: SetClubView;
}) {
  const club = useQuery(clubQuery(clubId));
  const userId = useAuthStore((state) => state.user?.id ?? null);

  // Offline with no copy of the club on this device: it can't load, and a
  // spinner would never end.
  if (isOfflineUnloaded(club)) {
    return (
      <Alert className="mx-auto mt-10 max-w-lg">
        <AlertDescription>
          You're offline, and this club hasn't been opened on this device
          before. It shows when you're back online.
        </AlertDescription>
      </Alert>
    );
  }
  if (club.isPending) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="size-6 animate-spin text-fg-muted" />
      </div>
    );
  }
  // A failed refresh keeps the club as last loaded (offline, from the
  // device's copy); only a club never loaded is an error.
  if (club.error && !club.data) {
    return (
      <Alert variant="destructive" className="mx-auto mt-10 max-w-lg">
        <AlertDescription>
          {errorMessage(club.error, "Couldn't load the club.")}
        </AlertDescription>
      </Alert>
    );
  }
  if (!club.data) {
    return (
      <StatusScreen
        code="404"
        title="Club not found"
        actions={<Button render={<Link to="/clubs" />}>See your clubs</Button>}
      >
        This link doesn't lead to a club. It may have been deleted.
      </StatusScreen>
    );
  }
  return (
    <ClubPage
      club={club.data}
      isOwner={!!userId && club.data.owner_id === userId}
      view={view}
      onView={onView}
    />
  );
}

function ClubPage({
  club,
  isOwner,
  view,
  onView,
}: {
  club: Club;
  isOwner: boolean;
  view: ClubView;
  onView: SetClubView;
}) {
  const matches = useClubMatches(club.id);
  const now = new Date(useNow(60_000));
  // Add result starts from the club's latest match's players. Keyed, so
  // each opening starts from the latest again.
  const [add, setAdd] = useState<{ from: ClubMatch | null; key: number }>({
    from: null,
    key: 0,
  });
  const [isAddOpen, setAddOpen] = useState(false);
  const openAdd = (from: ClubMatch | null) => {
    setAdd((current) => ({ from, key: current.key + 1 }));
    setAddOpen(true);
  };
  const [isEditOpen, setEditOpen] = useState(false);
  const [isPeopleOpen, setPeopleOpen] = useState(false);
  // Names linked to accounts: avatars on the table, the join link's sheet.
  const clubLinks = useClubLinks(club.id);
  // The owner and the club's admins start matches and add results.
  const role = isOwner
    ? 'owner'
    : clubLinks.me?.role === 'admin'
      ? 'admin'
      : null;
  // The account that adds results: the one signed in, when it runs the
  // club. The server saves them under the club's owner.
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const runnerId = role ? userId : null;
  // Offline, the results this device saved still show; the rest wait.
  const results = matches.isOffline
    ? matches.rows.length
      ? 'list'
      : 'none'
    : matches.isLoading
      ? 'loading'
      : 'list';
  // A pairing's games, from its row in Results, open while the URL names
  // the pairing. Found again in each render, so a game saved or deleted
  // shows in the list.
  const gamesGroup = view.games
    ? pairingByKey(matches.finished, matches.byId, now, view.games)
    : undefined;
  // A pairing that's gone (its last game deleted) closes its sheet for
  // good, so it can't open by itself when a game brings it back.
  const isGamesGone =
    !!view.games && !matches.isLoading && !matches.error && !gamesGroup;
  useEffect(() => {
    if (isGamesGone) onView({ games: undefined });
  }, [isGamesGone, onView]);
  const startOfToday = periodStart('today', now)?.getTime() ?? 0;
  const { remember } = useRecentClubs();
  // So whoever came from the group's link finds the club again on /clubs.
  useEffect(() => {
    remember({ id: club.id, name: club.name });
  }, [club.id, club.name, remember]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-8">
      <ClubHeader
        club={club}
        role={role}
        hasTypeableSports={typeableSports(club.sports).length > 0}
        onAddResult={() => openAdd(latestPlayed(matches.rows))}
        onEdit={() => setEditOpen(true)}
        onPeople={() => setPeopleOpen(true)}
      />
      {matches.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {errorMessage(matches.error, "Couldn't load the results.")}
          </AlertDescription>
        </Alert>
      )}
      {matches.live.length > 0 && (
        <LiveNow
          clubId={club.id}
          matches={matches.live}
          summaries={matches.byId}
        />
      )}
      {matches.isOffline && (
        <Alert>
          <AlertDescription>
            {matches.rows.length
              ? "You're offline. Results saved on this device show here, the rest when you're back online."
              : "You're offline. The table and results show when you're back online."}
          </AlertDescription>
        </Alert>
      )}
      {results === 'none' ? null : results === 'loading' ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-fg-muted" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <ClubTableCard
            club={club}
            isOwner={isOwner}
            clubLinks={clubLinks}
            results={matches.results}
            now={now}
            view={view}
            onView={onView}
          />
          <ClubResults
            // A new period starts from its first page.
            key={view.results ?? 'auto'}
            matches={matches.finished}
            summaries={matches.byId}
            now={now}
            period={view.results}
            onPeriod={(results) => onView({ results })}
            onGames={(group) => onView({ games: group.key })}
          />
        </div>
      )}
      {gamesGroup && (
        <PairingGamesDialog
          key={gamesGroup.key}
          club={club}
          accountId={runnerId}
          group={gamesGroup}
          isToday={
            Date.parse(playedAt(gamesGroup.items[0]!.match)) >= startOfToday
          }
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) onView({ games: undefined });
          }}
        />
      )}
      {runnerId && (
        <AddResultDialog
          key={`${club.id}:${add.key}`}
          from={add.from}
          club={club}
          matches={matches.rows}
          accountId={runnerId}
          open={isAddOpen}
          onOpenChange={setAddOpen}
        />
      )}
      {isOwner && isEditOpen && (
        <EditClubDialog
          club={club}
          links={clubLinks.byPlayer}
          onOpenChange={setEditOpen}
        />
      )}
      {isOwner && (
        <PeopleDialog
          club={club}
          clubLinks={clubLinks}
          open={isPeopleOpen}
          onOpenChange={setPeopleOpen}
        />
      )}
      {view.join && (
        <JoinClubDialog
          key={view.join}
          club={club}
          joinKey={view.join}
          clubLinks={clubLinks}
          onClose={() => onView({ join: undefined })}
        />
      )}
    </div>
  );
}
