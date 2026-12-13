import { createRouter } from '@tanstack/react-router';
import { ErrorStatus, NotFoundStatus } from '@/components/status-screen';
import type { AppPermission } from '@/data/profile';
import { queryClient } from '@/data/query-client';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    // TanStack Query owns caching; route loaders only warm it.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultErrorComponent: ({ error }) => <ErrorStatus error={error} />,
    defaultNotFoundComponent: NotFoundStatus,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
  interface HistoryState {
    /** The club page a match was opened from: its Back returns there. */
    fromClub?: string;
  }
  interface StaticDataRouteOption {
    /** Signed-in users need this permission (or any of these) to open the route. */
    requiredPermission?: AppPermission | readonly AppPermission[];
    /**
     * The broadcast overlay renders light whatever the user's theme, so
     * dark mode never tints an OBS feed.
     * lib/theme-script.ts applies the same rule before React mounts.
     */
    forceLightTheme?: boolean;
    /**
     * A new deploy is never offered in a toast here (client-services.ts): the
     * court is tapped mid-rally, the TV board and the overlays are on show with
     * no one at them. The page takes the new files at its next navigation.
     */
    hidesUpdateToast?: boolean;
    /** The app's (isNative) header title for this page; NativeHeader reads it. */
    title?: string;
  }
}
