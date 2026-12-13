import { createFileRoute } from '@tanstack/react-router';
import { themeSearchSchema } from '@/features/broadcast/theme-search';
import { DynamicOverlayScreen } from '@/features/dynamic/dynamic-overlay-screen';

// Public (lib/access.ts suffix rule): OBS's browser is never signed in.
export const Route = createFileRoute('/d/$id/overlay')({
  validateSearch: themeSearchSchema,
  staticData: { forceLightTheme: true, hidesUpdateToast: true },
  head: () => ({ meta: [{ title: 'Overlay · Scoreboard' }] }),
  component: DynamicOverlayRoute,
});

function DynamicOverlayRoute() {
  const { id } = Route.useParams();
  const { theme } = Route.useSearch();
  return <DynamicOverlayScreen dynamicId={id} themeOverride={theme} />;
}
