import { createFileRoute } from '@tanstack/react-router';
import { OverlayScreen } from '@/features/broadcast/overlay-screen';
import { themeSearchSchema } from '@/features/broadcast/theme-search';

export const Route = createFileRoute('/m/$id/overlay')({
  validateSearch: themeSearchSchema,
  staticData: { forceLightTheme: true, hidesUpdateToast: true },
  head: () => ({ meta: [{ title: 'Overlay · Scoreboard' }] }),
  component: OverlayRoute,
});

function OverlayRoute() {
  const { id } = Route.useParams();
  const { theme } = Route.useSearch();
  return <OverlayScreen matchId={id} themeOverride={theme} />;
}
