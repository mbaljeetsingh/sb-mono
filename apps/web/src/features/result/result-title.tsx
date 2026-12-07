import type { RacquetState } from '@sb/engine';
import { cn } from '@/lib/utils';
import type { MatchView } from '@/features/viewer/use-match-view';

const REASONS = {
  walkover: 'walkover',
  retirement: 'retired',
  default: 'disqualified',
} as const;

/** "Arjun / Ravi win", the format, and how it ended if not on points. */
export function ResultTitle({
  view,
  state,
}: {
  view: MatchView;
  state: RacquetState;
}) {
  const { who } = view;
  const winner = state.winner;
  const loser = winner === 'A' ? 'B' : 'A';
  const reason =
    state.endReason && state.endReason !== 'normal'
      ? state.endReason === 'walkover'
        ? 'By walkover.'
        : `${who.team(loser)} ${REASONS[state.endReason]}.`
      : '';
  return (
    <div>
      <h1 className="text-[clamp(1.75rem,8vw,2.75rem)] leading-tight font-bold tracking-tight">
        {winner ? (
          <>
            <span
              className={cn(
                winner === 'A' ? 'text-team-a-text' : 'text-team-b-text'
              )}
            >
              {who.team(winner)}
            </span>{' '}
            {who.team(winner).includes('/') ? 'win' : 'wins'}
          </>
        ) : (
          'Match over'
        )}
      </h1>
      <p className="mt-1 text-[17px] text-muted-foreground">
        {view.description} {reason}
        {view.courtLabel && ` ${view.courtLabel}.`}
      </p>
    </div>
  );
}
