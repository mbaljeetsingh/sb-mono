import type { GameScore, RacquetState } from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { Check } from 'lucide-react';
import { SyncStatusPill } from '@/components/sync-status-pill';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { IntervalBadge } from './interval-badge';

// The small read-outs around the court: finished games, the live / sync
// state and the scoreline's passing states (deuce, interval, squash's set
// choice).

const PILL =
  'inline-flex h-8 shrink-0 items-center gap-2 rounded-full bg-muted px-3 text-[13px] font-semibold whitespace-nowrap tabular-nums';

type FinishedGamesProps = {
  games: GameScore[];
  unit: string;
  /** Phones: the last one, so it fits. */
  latestOnly?: boolean;
  className?: string;
};

/** "Game 1  18 to 21": each finished game, the winner's score in its
 *  colour. */
export function FinishedGames({
  games,
  unit,
  latestOnly = false,
  className,
}: FinishedGamesProps) {
  if (games.length === 0) return null;
  const word = unit === 'set' ? 'Set' : 'Game';
  const isOne = latestOnly || games.length === 1;
  const label = isOne ? `${word} ${games.length}` : `${word}s`;
  const shown = latestOnly ? games.slice(-1) : games;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-2 font-semibold whitespace-nowrap tabular-nums',
        className
      )}
    >
      <span className="text-muted-foreground">{label}</span>
      {shown.map((g, i) => (
        // Index as key: games are positional
        <span key={i} className="inline-flex items-center gap-1.5">
          <span className={cn(g.a > g.b && 'text-team-a-text')}>{g.a}</span>
          <span className="text-muted-foreground">to</span>
          <span className={cn(g.b > g.a && 'text-team-b-text')}>{g.b}</span>
        </span>
      ))}
    </span>
  );
}

/** The same in a pill. */
export function GamesPill({ className, ...finished }: FinishedGamesProps) {
  return <FinishedGames {...finished} className={cn(PILL, className)} />;
}

/** Live with a red dot (never colour alone), Final once over, or the sync
 *  queue while points wait to upload. */
export function LivePill({
  isOver,
  pending,
  isOnline,
  showSynced = false,
}: {
  isOver: boolean;
  pending: number;
  isOnline: boolean;
  /** Desktop: say so when everything is up. */
  showSynced?: boolean;
}) {
  if (pending > 0)
    return <SyncStatusPill pending={pending} isOnline={isOnline} />;
  return (
    <span className="flex items-center gap-2">
      {showSynced && (
        <span className={cn(PILL, 'text-success')}>
          <Check className="size-4" aria-hidden="true" />
          All points synced
        </span>
      )}
      <span className={PILL}>
        {!isOver && (
          <span className="size-2 rounded-full bg-live" aria-hidden="true" />
        )}
        {isOver ? 'Final' : 'Live'}
      </span>
    </span>
  );
}

const BADGE = 'bg-warning-soft font-bold tracking-wider text-warning uppercase';

/** Deuce, the interval clock and squash's set-one / set-two target. */
export function StatusBadges({
  state,
  events,
  setChoiceAt,
}: {
  state: RacquetState;
  events: readonly MatchEvent[];
  setChoiceAt: number;
}) {
  const hasTarget = state.gameTarget && !state.betweenGames && !state.matchOver;
  if (!state.isDeuce && !state.atInterval && !hasTarget) return null;
  return (
    <span className="flex items-center gap-1.5">
      {state.isDeuce && <Badge className={BADGE}>Deuce</Badge>}
      {state.atInterval && <IntervalBadge events={events} />}
      {hasTarget && (
        <Badge className={BADGE}>
          {state.gameTarget === setChoiceAt + 2 ? 'Set two' : 'Set one'} · to{' '}
          {state.gameTarget}
        </Badge>
      )}
    </span>
  );
}
