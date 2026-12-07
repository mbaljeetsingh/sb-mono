import { createRouter } from '@tanstack/react-router';
import { ErrorStatus, NotFoundStatus } from '@/components/status-screen';
import type { AppPermission } from '@/data/profile';
import { queryClient } from '@/data/query-client';
import { routeTree } from './routeTree.gen';

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  // TanStack Query owns caching; route loaders only warm it.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultErrorComponent: ({ error }) => <ErrorStatus error={error} />,
  defaultNotFoundComponent: NotFoundStatus,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    /** Signed-in users need this permission (or any of these) to open the route. */
    requiredPermission?: AppPermission | readonly AppPermission[];
    /**
     * Broadcast surfaces (overlay, scoreboard) render light whatever the
     * user's theme, so dark mode never tints an OBS feed or a venue TV.
     * index.html applies the same rule before React mounts.
     */
    forceLightTheme?: boolean;
  }
}
