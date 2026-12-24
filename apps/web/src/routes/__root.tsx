import { PlatformProvider } from '@sb/app';
import { SyncProvider } from '@sb/sync/react';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import {
  createRootRouteWithContext,
  type ErrorComponentProps,
  HeadContent,
  Outlet,
  Scripts,
  useMatches,
  useRouter,
} from '@tanstack/react-router';
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ErrorStatus,
  FullPage,
  NotFoundStatus,
} from '@/components/status-screen';
import { NativeShellEffects } from '@/components/native-shell-effects';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/toast';
import { queryClient } from '@/data/query-client';
import { createQueryPersister, persistOptions } from '@/data/query-persist';
import { syncClient } from '@/data/sync';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import appCss from '@/index.css?url';
import { startClientServices } from '@/app/client-services';
import { webPlatform } from '@/app/platform';
import { isGuestOnlyPath, isPublicPath } from '@/lib/access';
import { smartAppBanner } from '@/lib/deep-link';
import { APP_STORE_ID } from '@/lib/stores';
import { isNative } from '@/lib/native';
import { themeScript } from '@/lib/theme-script';
import { initAuth, useAuthStore } from '@/stores/auth';
import { guardAccess } from './-access';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    // Destructured rather than `beforeLoad: guardAccess`: checking the guard's
    // whole signature against the root's own context type is circular.
    // The root's beforeLoad runs on the server too, even though every page
    // renders in the browser (src/start.ts). Access needs the signed-in user,
    // which only the browser has: useGuardOnLoad runs it there before anything shows.
    beforeLoad: ({ location, matches }) =>
      typeof window === 'undefined'
        ? undefined
        : guardAccess({ location, matches }),
    head: ({ matches }) => {
      const page = matches.at(-1);
      const banner = smartAppBanner(
        APP_STORE_ID,
        SITE,
        page?.pathname ?? '/',
        page?.search
      );
      return {
        // iOS Safari's Smart App Banner; ignored by OBS and TVs.
        meta: [...DOCUMENT_META, { name: 'apple-itunes-app', content: banner }],
        links: DOCUMENT_LINKS,
      };
    },
    shellComponent: RootDocument,
    component: RootLayout,
    errorComponent: RootError,
    notFoundComponent: RootNotFound,
  }
);

const SITE = 'https://usescoreboard.app';
const TITLE = 'Scoreboard — live scorecards for racquet sports';
const SHARE_TEXT =
  'Score from your phone courtside. Show the overlay in OBS, Streamlabs or full screen on a TV.';

// Link previews: crawlers don't run JS, so these are in the server's HTML.
const DOCUMENT_META = [
  { charSet: 'utf-8' },
  {
    name: 'viewport',
    content:
      'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover',
  },
  { name: 'theme-color', content: '#0d1b4a' },
  { name: 'mobile-web-app-capable', content: 'yes' },
  { name: 'apple-mobile-web-app-capable', content: 'yes' },
  {
    name: 'apple-mobile-web-app-status-bar-style',
    content: 'black-translucent',
  },
  { title: 'Scoreboard' },
  {
    name: 'description',
    content:
      'Live scorecards for badminton, tennis, pickleball and table tennis. Score from your phone courtside and show the overlay in OBS, Streamlabs or full screen on a TV.',
  },
  { property: 'og:type', content: 'website' },
  { property: 'og:site_name', content: 'Scoreboard' },
  { property: 'og:title', content: TITLE },
  {
    property: 'og:description',
    content: `${SHARE_TEXT} Free and open source, no sign-up needed.`,
  },
  { property: 'og:url', content: `${SITE}/` },
  { property: 'og:image', content: `${SITE}/og-image.png?v=2` },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  {
    property: 'og:image:alt',
    content: 'Scoreboard — a live scorecard for racquet sports',
  },
  { name: 'twitter:card', content: 'summary_large_image' },
  { name: 'twitter:title', content: TITLE },
  { name: 'twitter:description', content: SHARE_TEXT },
  { name: 'twitter:image', content: `${SITE}/og-image.png?v=2` },
];

const DOCUMENT_LINKS = [
  { rel: 'stylesheet', href: appCss },
  { rel: 'manifest', href: '/manifest.webmanifest' },
  { rel: 'icon', type: 'image/png', href: '/favicon.png' },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
];

/** The document the server sends; everything inside #root renders in the browser. */
function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <HeadContent />
      </head>
      <body>
        <div id="root">{children}</div>
        <Scripts />
      </body>
    </html>
  );
}

/** The app-wide providers, shared by the layout and the root error screen. */
function AppProviders({
  children,
  forcedTheme,
}: {
  children: ReactNode;
  forcedTheme?: 'light';
}) {
  // The loaded pages kept on the device, so they show offline. Not on the
  // server, which only sends the shell.
  const [persister] = useState(() =>
    typeof window === 'undefined'
      ? null
      : createQueryPersister({
          whenKnown: initAuth,
          userId: () => useAuthStore.getState().user?.id ?? null,
        })
  );
  const app = (
    <SyncProvider client={syncClient}>
      <PlatformProvider platform={webPlatform}>
        <ThemeProvider forcedTheme={forcedTheme}>{children}</ThemeProvider>
      </PlatformProvider>
    </SyncProvider>
  );
  return persister ? (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions(persister)}
    >
      {app}
    </PersistQueryClientProvider>
  ) : (
    <QueryClientProvider client={queryClient}>{app}</QueryClientProvider>
  );
}

function RootLayout() {
  const router = useRouter();
  const isGuarded = useGuardOnLoad();
  const { mode } = useLayoutMode();
  useEffect(() => startClientServices(router), [router]);
  const forcedTheme = useMatches({
    select: (matches) =>
      matches.some((match) => match.staticData.forceLightTheme)
        ? ('light' as const)
        : undefined,
  });
  return (
    <AppProviders forcedTheme={forcedTheme}>
      {isGuarded && <Outlet />}
      {/* A computer: the middle of the bottom edge, clear of the Start button,
          the court and the match panel. Elsewhere: above the tab bar, the
          court's bottom bar and the home indicator. */}
      <Toaster
        className={
          mode === 'desktop'
            ? 'sm:inset-x-4 sm:mx-auto'
            : 'bottom-safe-offset-24'
        }
      />
      {isNative && <NativeShellEffects />}
    </AppProviders>
  );
}

/**
 * A full page load hydrates the routes without running their beforeLoad in
 * the browser, where the signed-in user is known, so the access guard
 * (./-access) never ran: a signed-out visitor saw /profile, a signed-in one
 * the sign-in form. Once mounted, read the session and load the routes
 * again, which runs every beforeLoad and redirects if the guard says so.
 * A guarded page shows after that; a public one (the court, overlays, setup)
 * at once, since reading the session offline can take half a minute.
 */
function useGuardOnLoad(): boolean {
  const router = useRouter();
  // The page it loaded on, which is all a public page waits for. Hydration
  // gets the server's answer (hidden, as it rendered), then the browser's,
  // before the first paint: reading it in the first render fails hydration.
  const [loadPath] = useState(() =>
    typeof window === 'undefined' ? '' : window.location.pathname
  );
  const isPublicLoad = useSyncExternalStore(
    noSubscribe,
    () => isPublicPath(loadPath) && !isGuestOnlyPath(loadPath),
    () => false
  );
  const [isGuarded, setGuarded] = useState(false);
  useEffect(() => {
    let isActive = true;
    initAuth()
      .then(() => router.invalidate())
      .catch((error: unknown) => console.warn('[access] guard on load', error))
      .finally(() => {
        if (isActive) setGuarded(true);
      });
    return () => {
      isActive = false;
    };
  }, [router]);
  return isPublicLoad || isGuarded;
}

const noSubscribe = () => () => {};

// Renders in place of RootLayout (a guard refused the route), so it brings the
// providers its header needs (the sync pill reads the sync client).
function RootError({ error }: ErrorComponentProps) {
  return (
    <AppProviders>
      <FullPage>
        <ErrorStatus error={error} />
      </FullPage>
    </AppProviders>
  );
}

// Can also render in place of RootLayout (a beforeLoad threw notFound()).
function RootNotFound() {
  return (
    <AppProviders>
      <FullPage>
        <NotFoundStatus />
      </FullPage>
    </AppProviders>
  );
}
