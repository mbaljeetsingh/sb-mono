import { Link } from '@tanstack/react-router';
import { Trophy } from 'lucide-react';
import { type RefObject, useRef } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useNow } from '@sb/app';
import { useOnVisible } from '@/hooks/use-on-visible';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { errorMessage } from '@/lib/errors';
import { MatchListItem } from './match-list-item';
import { PullIndicator } from './pull-indicator';
import { useMatchList } from './use-match-list';

const SignInLink = () => (
  <Link
    to="/auth/signin"
    search={{ redirect: '/?history=1' }}
    className="underline"
  >
    Sign in
  </Link>
);

/** Past matches: this device's and, when signed in, the account's, merged.
 *  The history sheet's content; pulling its scroller down refreshes. */
export function MatchHistory({
  onStartNew,
  scrollRef,
}: {
  onStartNew: () => void;
  scrollRef: RefObject<HTMLElement | null>;
}) {
  const list = useMatchList();
  const pull = usePullToRefresh(scrollRef, list.refresh);
  const now = new Date(useNow(60_000));
  const sentinel = useRef<HTMLDivElement>(null);
  const canLoadMore = list.hasNextPage && !list.isFetchingNextPage;
  useOnVisible(sentinel, list.fetchNextPage, { enabled: canLoadMore });

  const isEmpty = !list.isLoading && !list.error && list.rows.length === 0;

  return (
    <div className="w-full">
      <PullIndicator {...pull} />
      {!list.isSignedIn && list.rows.length > 0 && (
        <div className="mb-4 rounded-md border border-dashed border-border-strong bg-surface px-3 py-2 text-xs text-fg-muted">
          <p>
            Showing matches scored on this device. <SignInLink /> to sync them
            to your account and access from anywhere.
          </p>
          <p className="mt-1 text-fg-subtle">
            Anonymous matches expire after 30 days. Signed-in matches are kept
            indefinitely.
          </p>
        </div>
      )}

      {list.error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>
            Couldn't load matches: {errorMessage(list.error)}
          </AlertDescription>
        </Alert>
      )}

      <ul className="flex flex-col gap-2">
        {list.rows.map((match) => (
          <MatchListItem
            key={match.id}
            match={match}
            summary={list.summaries.get(match.id)}
            onAir={list.onAirName(match.id)}
            showOnAirName={list.hasSeveralStreams}
            now={now}
          />
        ))}
      </ul>

      {isEmpty && (
        <EmptyState isSignedIn={list.isSignedIn} onStartNew={onStartNew} />
      )}

      <div ref={sentinel} className="py-4 text-center text-xs text-fg-subtle">
        {list.isLoading || list.isFetchingNextPage
          ? 'Loading…'
          : list.isSignedIn && list.rows.length > 0 && !list.hasNextPage
            ? 'End of list'
            : null}
      </div>
      {canLoadMore && (
        <Button
          variant="outline"
          size="sm"
          className="mx-auto flex"
          onClick={list.fetchNextPage}
        >
          Load more
        </Button>
      )}
    </div>
  );
}

// What a first-time visitor sees, so it carries the real call to action.
function EmptyState({
  isSignedIn,
  onStartNew,
}: {
  isSignedIn: boolean;
  onStartNew: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-surface-2 text-fg-muted">
        <Trophy className="size-5" />
      </span>
      <div>
        <p className="text-sm font-medium">
          {isSignedIn ? 'No matches yet.' : 'No matches on this device yet.'}
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          Create a match and it shows up here, no sign-up needed.
        </p>
      </div>
      <Button onClick={onStartNew}>Set up your first match</Button>
      {!isSignedIn && (
        <p className="text-xs text-fg-subtle">
          <SignInLink /> to keep matches across devices. Anonymous matches
          expire after 30 days.
        </p>
      )}
    </div>
  );
}
