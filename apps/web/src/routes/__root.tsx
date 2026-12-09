import { PlatformProvider } from '@sb/app';
import { SyncProvider } from '@sb/sync/react';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  type ErrorComponentProps,
  HeadContent,
  Outlet,
  useMatches,
} from '@tanstack/react-router';
import {
  ErrorStatus,
  FullPage,
  NotFoundStatus,
} from '@/components/status-screen';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/toast';
import { syncClient } from '@/data/sync';
import { webPlatform } from '@/lib/platform';
import { guardAccess } from './-access';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    // Destructured rather than `beforeLoad: guardAccess`: checking the guard's
    // whole signature against the root's own context type is circular.
    beforeLoad: ({ location, matches }) => guardAccess({ location, matches }),
    head: () => ({ meta: [{ title: 'Scoreboard' }] }),
    component: RootLayout,
    errorComponent: RootError,
    notFoundComponent: RootNotFound,
  }
);

function RootLayout() {
  const { queryClient } = Route.useRouteContext();
  const forcedTheme = useMatches({
    select: (matches) =>
      matches.some((match) => match.staticData.forceLightTheme)
        ? ('light' as const)
        : undefined,
  });
  return (
    <QueryClientProvider client={queryClient}>
      <SyncProvider client={syncClient}>
        <PlatformProvider platform={webPlatform}>
          <ThemeProvider forcedTheme={forcedTheme}>
            <HeadContent />
            <Outlet />
            <Toaster />
          </ThemeProvider>
        </PlatformProvider>
      </SyncProvider>
    </QueryClientProvider>
  );
}

// Renders in place of RootLayout (a guard refused the route), so it brings its
// own theme.
function RootError({ error }: ErrorComponentProps) {
  return (
    <ThemeProvider>
      <FullPage>
        <ErrorStatus error={error} />
      </FullPage>
    </ThemeProvider>
  );
}

function RootNotFound() {
  return (
    <FullPage>
      <NotFoundStatus />
    </FullPage>
  );
}
