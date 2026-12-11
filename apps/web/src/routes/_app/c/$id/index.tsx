import { createFileRoute, redirect } from '@tanstack/react-router';
import { ClubScreen } from '@/features/clubs/club-screen';
import { clubViewSearch, savedClubView } from '@/features/clubs/club-view';
import { useSetClubView } from '@/features/clubs/use-club-view';

// A club's page. An index route, so pages added under /c/$id later don't
// make this their layout. Public: the link is shared with the whole group.
// The search keeps what the page shows (`?period=week&results=month`).
export const Route = createFileRoute('/_app/c/$id/')({
  validateSearch: clubViewSearch,
  // Back without a query: what this tab showed last.
  beforeLoad: ({ params, search }) => {
    if (Object.values(search).some(Boolean)) return;
    const saved = savedClubView(params.id);
    if (saved) {
      throw redirect({
        to: '/c/$id',
        params,
        search: saved,
        replace: true,
      });
    }
  },
  staticData: { title: 'Club' },
  head: () => ({
    meta: [
      { title: 'Club · Scoreboard' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: ClubRoute,
});

function ClubRoute() {
  const { id } = Route.useParams();
  const view = Route.useSearch();
  const setView = useSetClubView(id);
  return <ClubScreen key={id} clubId={id} view={view} onView={setView} />;
}
