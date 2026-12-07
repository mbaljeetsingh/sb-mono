import { Link } from '@tanstack/react-router';
import { Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

const REASONS = {
  expired: {
    title: 'Match expired',
    body: "Anonymous matches are kept for 30 days. This one's been archived.",
  },
  deleted: {
    title: 'Match deleted',
    body: "The owner deleted this match. There's no recovering it.",
  },
  bad: {
    title: 'Match not found',
    body: 'Double-check the URL — IDs are case-sensitive.',
  },
} as const;

export type MatchNotFoundReason = keyof typeof REASONS;

/** Bare 404 for match URLs, with the reason when the app knows it. */
export function MatchNotFoundScreen({
  reason = 'bad',
}: {
  reason?: MatchNotFoundReason;
}) {
  const { title, body } = REASONS[reason];
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center bg-background px-6 text-center font-sans text-foreground">
      <p className="absolute top-16 left-6 font-accent text-2xl font-bold">
        scoreboard
      </p>
      <p className="score mb-2 text-[96px] leading-none tracking-tight text-border-strong">
        404
      </p>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mb-7 max-w-xs text-sm leading-relaxed text-fg-muted">
        {body}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button
          size="lg"
          className="h-11 font-semibold"
          render={<Link to="/new" />}
        >
          <Play />
          Start a new match
        </Button>
        <Button variant="ghost" render={<Link to="/" />}>
          Go to home
        </Button>
      </div>
      <p className="absolute bottom-8 text-[11px] text-fg-subtle">
        scoreboard.app
      </p>
    </div>
  );
}
