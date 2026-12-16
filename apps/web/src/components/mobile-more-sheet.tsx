import { Link, useRouterState } from '@tanstack/react-router';
import {
  Cast,
  ChevronRight,
  FileText,
  History,
  LogIn,
  LogOut,
  type LucideIcon,
  Shield,
  User,
  Users,
  UserPlus,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { REPO_URL } from '@/components/app-footer';
import { AppearanceSetting } from '@/components/appearance-setting';
import { GitHubIcon } from '@/components/brand-icons';
import { GetTheApp } from '@/components/get-the-app';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useSignOut } from '@/features/auth/use-sign-out';
import { isNative } from '@/lib/native';
import { CLUBS, HISTORY, signInSearch } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { useIsAuthenticated } from '@/stores/auth';

const ROW =
  'h-12 w-full justify-start gap-3 rounded-none px-4 text-[15px] font-medium';

function RowBody({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="flex size-5 items-center justify-center text-fg-muted">
        {icon}
      </span>
      <span className="flex-1 text-left">{children}</span>
      <ChevronRight className="text-fg-subtle" />
    </>
  );
}

/** A grouped list, like a settings screen: rows share one rounded card. */
export function RowGroup({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl bg-card">
      {children}
    </div>
  );
}

export function LinkRow({
  icon: Icon,
  to,
  search,
  onClick,
  children,
}: {
  icon: LucideIcon;
  to:
    | '/new'
    | '/history'
    | '/clubs'
    | '/profile'
    | '/obs'
    | '/auth/signin'
    | '/auth/signup'
    | '/privacy'
    | '/terms';
  search?: { redirect: string };
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      className={ROW}
      render={<Link to={to} search={search} onClick={onClick} />}
    >
      <RowBody icon={<Icon />}>{children}</RowBody>
    </Button>
  );
}

/**
 * The tab bar's More: the account, OBS links, appearance, the legal pages,
 * the store badges and GitHub. Everything the tabs don't already reach.
 * Setup's Menu on a phone on its side, where there's no tab bar, opens it
 * with the tabs' places too.
 */
export function MobileMoreSheet({
  isOpen,
  onOpenChange,
  hasPlaces = false,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** History and Clubs too, where no tab bar shows them. */
  hasPlaces?: boolean;
}) {
  const isAuthenticated = useIsAuthenticated();
  const location = useRouterState({ select: (state) => state.location });
  const handleSignOut = useSignOut();
  const close = () => onOpenChange(false);

  return (
    <Sheet open={isOpen} onOpenChange={(open: boolean) => onOpenChange(open)}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] max-w-lg overflow-y-auto rounded-t-3xl border-x-0 bg-background pb-[max(1rem,env(safe-area-inset-bottom))] sm:border-x"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border-strong"
        />
        <SheetHeader className="px-5 pt-3 pb-4">
          <SheetTitle className="text-xl font-bold tracking-tight">
            More
          </SheetTitle>
          <SheetDescription className="sr-only">
            Account, OBS links, appearance, app downloads and legal pages
          </SheetDescription>
        </SheetHeader>
        <nav className="flex flex-col gap-4 px-3">
          <RowGroup>
            {isAuthenticated ? (
              <LinkRow icon={User} to="/profile" onClick={close}>
                Profile
              </LinkRow>
            ) : (
              <>
                <LinkRow
                  icon={LogIn}
                  to="/auth/signin"
                  search={signInSearch(location)}
                  onClick={close}
                >
                  Sign in
                </LinkRow>
                <LinkRow icon={UserPlus} to="/auth/signup" onClick={close}>
                  Create account
                </LinkRow>
              </>
            )}
            {hasPlaces && (
              <>
                <LinkRow icon={History} to={HISTORY.to} onClick={close}>
                  Match history
                </LinkRow>
                <LinkRow icon={Users} to={CLUBS.to} onClick={close}>
                  Clubs
                </LinkRow>
              </>
            )}
            <LinkRow icon={Cast} to="/obs" onClick={close}>
              OBS links
            </LinkRow>
          </RowGroup>

          <RowGroup>
            <LinkRow icon={Shield} to="/privacy" onClick={close}>
              Privacy
            </LinkRow>
            <LinkRow icon={FileText} to="/terms" onClick={close}>
              Terms
            </LinkRow>
            <Button
              variant="ghost"
              className={ROW}
              render={
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the Button renders its children into it
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={close}
                />
              }
            >
              <RowBody icon={<GitHubIcon className="size-4" />}>
                Source on GitHub
              </RowBody>
            </Button>
          </RowGroup>

          <AppearanceSetting className="rounded-2xl bg-card px-4 py-3" />

          <GetTheAppCard />

          <p className="text-center text-xs text-fg-muted">
            Scoreboard v{__APP_VERSION__}
          </p>

          {isAuthenticated && (
            <Button
              variant="ghost"
              className={cn(
                ROW,
                'justify-center rounded-2xl bg-card text-destructive hover:bg-destructive/10 hover:text-destructive'
              )}
              onClick={() => {
                close();
                void handleSignOut();
              }}
            >
              <LogOut />
              Sign out
            </Button>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

/** The store badges; the app shows neither. */
function GetTheAppCard() {
  if (isNative) return null;
  return (
    <section className="rounded-2xl bg-card px-4 pt-4 pb-5 text-center">
      <h2 className="text-[15px] font-semibold">Get the app</h2>
      <p className="mt-0.5 mb-3.5 text-sm text-fg-muted">
        Scoreboard for iPhone and Android.
      </p>
      <GetTheApp className="justify-center" />
    </section>
  );
}
