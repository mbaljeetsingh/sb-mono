import { Link, useRouter } from '@tanstack/react-router';
import { History, House, Play, RefreshCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { AppHeader } from '@/components/app-header';
import { NativeHeader } from '@/components/native-header';
import { Button } from '@/components/ui/button';
import { AccessDeniedError } from '@/lib/errors';
import { isNative } from '@/lib/native';
import { HISTORY } from '@/lib/nav';

/**
 * Big status code in the court's numeral face (Inter 800), a title, one line
 * of help and the way out: one primary action and a quiet second one.
 */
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
      <p
        aria-hidden="true"
        className="mb-4 text-[112px] leading-[0.8] font-extrabold tracking-[-0.05em] text-border-strong tabular-nums"
      >
        {code}
      </p>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 mb-8 max-w-sm text-[15px] leading-relaxed text-fg-muted">
        {children}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">{actions}</div>
    </div>
  );
}

/** A status screen as a whole page, with the header (the app's Back bar in
 *  the app), for layoutless errors. */
export function FullPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background font-sans text-foreground">
      {isNative ? <NativeHeader /> : <AppHeader />}
      {children}
    </div>
  );
}

export const STATUS_PRIMARY = 'h-12 w-full text-base font-semibold';
export const STATUS_SECONDARY = 'h-11 w-full text-[15px]';

export function StartMatchButton() {
  return (
    <Button size="lg" className={STATUS_PRIMARY} render={<Link to="/new" />}>
      <Play />
      Start a match
    </Button>
  );
}

export function HistoryButton() {
  return (
    <Button
      variant="ghost"
      className={STATUS_SECONDARY}
      render={<Link to={HISTORY.to} search={HISTORY.search} />}
    >
      <History />
      Match history
    </Button>
  );
}

function HomeButton() {
  return (
    <Button
      variant="ghost"
      className={STATUS_SECONDARY}
      render={<Link to="/new" />}
    >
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
          <HistoryButton />
        </>
      }
    >
      Nothing lives at this address. Check the link, or start from the court.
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
            className={STATUS_PRIMARY}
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
        'This page hit an unexpected error. Match data is safe: points are stored on this device and in the cloud.'}
    </StatusScreen>
  );
}
