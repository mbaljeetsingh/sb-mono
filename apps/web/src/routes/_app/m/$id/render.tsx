import { createFileRoute, redirect } from '@tanstack/react-router';
import { RenderScreen } from '@/features/render/render-screen';
import { initAuth, useAuthStore } from '@/stores/auth';

// Admin-only while in beta (browser-dependent, compute-heavy).
// /m/ is a public prefix, so the gate lives here rather than in lib/access.
export const Route = createFileRoute('/_app/m/$id/render')({
  staticData: { hidesUpdateToast: true },
  head: () => ({ meta: [{ title: 'Render · Scoreboard' }] }),
  beforeLoad: async ({ params, location }) => {
    await initAuth();
    const { user, role } = useAuthStore.getState();
    if (!user) {
      throw redirect({
        to: '/auth/signin',
        search: { redirect: location.href },
        replace: true,
      });
    }
    if (role !== 'admin') {
      throw redirect({ to: '/m/$id', params, replace: true });
    }
  },
  component: RenderRoute,
});

function RenderRoute() {
  const { id } = Route.useParams();
  return <RenderScreen matchId={id} />;
}
