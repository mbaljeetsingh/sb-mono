import { useNow } from '@sb/app';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusScreen } from '@/components/status-screen';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { type Club, type ClubMatch, clubQuery } from '@/data/clubs';
import { periodStart } from '@/lib/club-table';
import { typeableSports } from '@/lib/club-sports';
import { errorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/auth';
import { AddResultDialog } from './add-result-dialog';
import { ClubHeader } from './club-header';
import { ClubResults, LiveNow } from './club-results';
import { playedAt } from './result-row';
import { ClubTableCard } from './club-table-card';
import type { ClubView, SetClubView } from './club-view';
import { EditClubDialog } from './edit-club-dialog';
import { useClubMatches } from './use-club-matches';
import { useRecentClubs } from './use-recent-clubs';

/** /c/$id: anyone with the link sees the table and results; the owner
 *  adds results and manages the club here. */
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

  if (club.isPending) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="size-6 animate-spin text-fg-muted" />
      </div>
    );
  }
  if (club.error) {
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
      ownerId={club.data.owner_id === userId ? userId : null}
      view={view}
      onView={onView}
    />
  );
}

function ClubPage({
  club,
  ownerId,
  view,
  onView,
}: {
  club: Club;
  ownerId: string | null;
  view: ClubView;
  onView: SetClubView;
}) {
  const matches = useClubMatches(club.id);
  const now = new Date(useNow(60_000));
  // Add result starts from a match's players: today's latest from the
  // header, the pairing's from Add game. Keyed, so each opening starts
  // from its own.
  const [add, setAdd] = useState<{ from: ClubMatch | null; key: number }>({
    from: null,
    key: 0,
  });
  const [isAddOpen, setAddOpen] = useState(false);
  const startOfToday = periodStart('today', now)?.getTime() ?? 0;
  const isToday = (match: ClubMatch) =>
    Date.parse(playedAt(match)) >= startOfToday;
  const openAdd = (from: ClubMatch | null) => {
    setAdd((current) => ({ from, key: current.key + 1 }));
    setAddOpen(true);
  };
  const [isEditOpen, setEditOpen] = useState(false);
  const { remember } = useRecentClubs();
  // So whoever came from the group's link finds the club again on /clubs.
  useEffect(() => {
    remember({ id: club.id, name: club.name });
  }, [club.id, club.name, remember]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-8">
      <ClubHeader
        club={club}
        isOwner={!!ownerId}
        hasTypeableSports={typeableSports(club.sports).length > 0}
        onAddResult={() => openAdd(matches.rows.find(isToday) ?? null)}
        onEdit={() => setEditOpen(true)}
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
      {matches.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-fg-muted" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <ClubTableCard
            club={club}
            results={matches.results}
            now={now}
            view={view}
            onView={onView}
          />
          <ClubResults
            // A new period starts from its first page.
            key={view.results ?? 'auto'}
            clubId={club.id}
            matches={matches.finished}
            summaries={matches.byId}
            isOwner={!!ownerId}
            now={now}
            period={view.results}
            onPeriod={(results) => onView({ results })}
            // Another game for today's pairings, in the same row.
            onAddGame={
              ownerId
                ? (match) => (isToday(match) ? () => openAdd(match) : undefined)
                : undefined
            }
          />
        </div>
      )}
      {ownerId && (
        <AddResultDialog
          key={`${club.id}:${add.key}`}
          from={add.from}
          club={club}
          matches={matches.rows}
          ownerId={ownerId}
          open={isAddOpen}
          onOpenChange={setAddOpen}
        />
      )}
      {ownerId && isEditOpen && (
        <EditClubDialog club={club} onOpenChange={setEditOpen} />
      )}
    </div>
  );
}
