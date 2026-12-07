import { Link, useRouter } from '@tanstack/react-router';
import { House, Play, RefreshCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { AppHeader } from '@/components/app-header';
import { Button } from '@/components/ui/button';
import { AccessDeniedError } from '@/lib/errors';

/** Big status code, a title, one line of help and the way out. */
export function StatusScreen({
  code,
  title,
  children,
  actions,
}: {
  code: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="score mb-2 text-[96px] leading-none tracking-tight text-border-strong">
        {code}
      </p>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mb-7 max-w-sm text-sm leading-relaxed text-fg-muted">
        {children}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">{actions}</div>
    </div>
  );
}

/** A status screen as a whole page, with the header, for layoutless errors. */
export function FullPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background font-sans text-foreground">
      <AppHeader />
      {children}
      <p className="flex h-14 shrink-0 items-end justify-center pb-4 text-[11px] text-fg-subtle">
        scoreboard.app
      </p>
    </div>
  );
}

function StartMatchButton() {
  return (
    <Button
      size="lg"
      className="h-11 font-semibold"
      render={<Link to="/new" />}
    >
      <Play />
      Start a new match
    </Button>
  );
}

function HomeButton() {
  return (
    <Button variant="ghost" render={<Link to="/" />}>
      <House />
      Go to home
    </Button>
  );
}

export function NotFoundStatus() {
  return (
    <StatusScreen
      code="404"
      title="Page not found"
      actions={
        <>
          <StartMatchButton />
          <HomeButton />
        </>
      }
    >
      That URL doesn't lead anywhere. Maybe the link was mistyped, or the page
      moved.
    </StatusScreen>
  );
}

export function ErrorStatus({ error }: { error: unknown }) {
  const router = useRouter();
  const isForbidden = error instanceof AccessDeniedError;
  const message = error instanceof Error ? error.message : '';
  if (!isForbidden) console.error('[route error]', error);
  return (
    <StatusScreen
      code={isForbidden ? '403' : 'Error'}
      title={isForbidden ? 'Access denied' : 'Something went wrong'}
      actions={
        <>
          <Button
            size="lg"
            className="h-11 font-semibold"
            onClick={() => void router.invalidate()}
          >
            <RefreshCcw />
            Try again
          </Button>
          <HomeButton />
        </>
      }
    >
      {message ||
        'An unexpected error broke this page. The match data is safe — your scores are stored locally and in the cloud.'}
    </StatusScreen>
  );
}
