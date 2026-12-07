import { useSyncStatus } from '@sb/sync/react';
import { Link } from '@tanstack/react-router';
import { AppLogo } from '@/components/app-logo';
import { NavUser } from '@/components/nav-user';
import { SyncStatusPill } from '@/components/sync-status-pill';
import { ThemeToggle } from '@/components/theme-toggle';
import { Separator } from '@/components/ui/separator';
import { useOnline } from '@/hooks/use-online';
import { useIsAuthenticated } from '@/stores/auth';

const NAV_LINK =
  'hidden text-sm font-medium underline-offset-4 hover:text-foreground hover:underline md:inline';

/**
 * Minimal top bar: logo, navigation, account and theme. No action buttons;
 * a screen's primary action belongs in its own page header.
 */
export function AppHeader() {
  const isAuthenticated = useIsAuthenticated();
  const isOnline = useOnline();
  const { total } = useSyncStatus();
  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] w-full items-center justify-between border-b bg-background/80 pt-[env(safe-area-inset-top)] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]">
      <AppLogo size="md" />
      <div className="flex items-center gap-3">
        <SyncStatusPill pending={total} isOnline={isOnline} />
        <Link
          to="/matches"
          className={`${NAV_LINK} text-fg-muted data-[status=active]:text-foreground`}
        >
          Matches
        </Link>
        <Separator orientation="vertical" className="hidden h-5 md:block" />
        {isAuthenticated ? (
          <NavUser />
        ) : (
          <Link to="/auth/signin" className={NAV_LINK}>
            Sign in
          </Link>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
