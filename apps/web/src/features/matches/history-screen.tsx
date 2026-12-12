import { useNavigate } from '@tanstack/react-router';
import { type RefObject, useMemo } from 'react';
import { MatchHistory } from './match-history';

/** Past matches, a page beside Clubs and Profile. */
export function HistoryScreen() {
  const navigate = useNavigate();
  // The page scrolls as a whole: pull-to-refresh watches the document.
  const scrollRef: RefObject<HTMLElement | null> = useMemo(
    () => ({
      current:
        typeof document === 'undefined' ? null : document.documentElement,
    }),
    []
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-10">
      <header className="px-1">
        <h1 className="text-2xl font-bold tracking-tight">History</h1>
        <p className="mt-0.5 text-sm text-fg-muted">
          Open a match to watch it, score it or see its result.
        </p>
      </header>
      <MatchHistory
        onStartNew={() => void navigate({ to: '/new' })}
        scrollRef={scrollRef}
      />
    </div>
  );
}
