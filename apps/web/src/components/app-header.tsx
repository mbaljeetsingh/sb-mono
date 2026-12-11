import { useSyncStatus } from '@sb/sync/react';
import { Link, useRouterState } from '@tanstack/react-router';
import { AppLogo } from '@/components/app-logo';
import { NavUser } from '@/components/nav-user';
import { SyncStatusPill } from '@/components/sync-status-pill';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button';
import { useOnline } from '@sb/sync/react';
import {
  CLUBS,
  HISTORY,
  accountTarget,
  isNavActive,
  signInSearch,
} from '@/lib/nav';
import { cn } from '@/lib/utils';
import { useIsAuthenticated } from '@/stores/auth';

const NAV_LINK = cn(
  buttonVariants({ variant: 'ghost' }),
  'hidden h-9 rounded-full px-3.5 text-sm font-medium text-fg-muted md:inline-flex aria-[current=page]:bg-secondary aria-[current=page]:text-foreground'
);

/**
 * Minimal top bar: logo, navigation, appearance (md and up) and account. No
 * action buttons; a screen's primary action belongs in its own page header. Keep h-14: the
 * setup and scoring screens size themselves against it.
 */
export function AppHeader() {
  const isAuthenticated = useIsAuthenticated();
  const location = useRouterState({ select: (state) => state.location });
  const isOnline = useOnline();
  const { total } = useSyncStatus();
  const isHistory = isNavActive(location, HISTORY);
  const signIn = accountTarget(false);
  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] w-full items-center justify-between border-b bg-background/80 pt-[env(safe-area-inset-top)] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]">
      <AppLogo size="md" />
      <div className="flex items-center gap-1.5">
        <SyncStatusPill pending={total} isOnline={isOnline} />
        <nav aria-label="Main" className="flex items-center gap-1">
          <Link
            to={HISTORY.to}
            search={HISTORY.search}
            aria-current={isHistory ? 'page' : undefined}
            className={NAV_LINK}
          >
            {HISTORY.label}
          </Link>
          <Link
            to={CLUBS.to}
            aria-current={isNavActive(location, CLUBS) ? 'page' : undefined}
            className={NAV_LINK}
          >
            {CLUBS.label}
          </Link>
          {!isAuthenticated && (
            <Link
              to="/auth/signin"
              search={signInSearch(location)}
              aria-current={isNavActive(location, signIn) ? 'page' : undefined}
              className={NAV_LINK}
            >
              {signIn.label}
            </Link>
          )}
        </nav>
        <ThemeToggle className="hidden md:inline-flex" />
        {isAuthenticated && <NavUser />}
      </div>
    </header>
  );
}
