import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/app-shell';

// Pathless layout: every route under _app/ gets the header, footer and tab
// bar. Broadcast and scoring surfaces (overlay, scoreboard, control,
// /d/*/overlay) live outside it and render bare.
export const Route = createFileRoute('/_app')({
  component: AppLayout,
});

function AppLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
