import { endReasonText, type RacquetState, winVerb } from '@sb/engine';
import { cn } from '@/lib/utils';
import type { MatchView } from '@sb/app';

/** A match ended before anyone won it: the games it got to. */
const stoppedTitle = (state: RacquetState) => {
  const { a, b } = state.gamesWon;
  if (state.matchOver) return 'Match over';
  return a + b > 0 ? `Stopped at ${a}–${b}` : 'Match stopped';
};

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
  const reason = endReasonText(state, who.team);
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
            {winVerb(who.team(winner))}
          </>
        ) : (
          stoppedTitle(state)
        )}
      </h1>
      <p className="mt-1 text-[17px] text-muted-foreground">
        {view.description} {reason}
        {view.courtLabel && ` ${view.courtLabel}.`}
      </p>
    </div>
  );
}
