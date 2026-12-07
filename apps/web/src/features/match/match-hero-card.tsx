import type { GameScore, RacquetState } from '@sb/engine';
import { getPreset } from '@sb/engine';
import { type MatchFormat, seriesLabel, type TeamNames } from '@sb/sync';
import { Trophy } from 'lucide-react';
import { matchStatusFrom } from '@/lib/match-summary';
import { cn } from '@/lib/utils';

type MatchHeroCardProps = {
  state: RacquetState;
  format: MatchFormat;
  /** Display names (useMatchRow's `names.teamNames`). */
  teamNames: TeamNames;
};

/** The match at a glance: status, format, the live or final score, and who won. */
export function MatchHeroCard({
  state,
  format,
  teamNames,
}: MatchHeroCardProps) {
  const isSingleGame = format.gamesToWin <= 1;
  const { matchOver, games, winner } = state;
  const status = matchStatusFrom(state);
  const current = games.at(-1) ?? { a: 0, b: 0 };
  // A walkover before the first rally leaves every game 0–0: that's no result,
  // so show dashes and let the winner line carry it.
  const hasScoreline = games.some((g) => g.a > 0 || g.b > 0);
  const showNumbers = !matchOver || hasScoreline;
  // A finished single game reads best as its points (21–15), not "1–0".
  const headline = (side: 'a' | 'b') =>
    !matchOver
      ? current[side]
      : isSingleGame
        ? (games[0]?.[side] ?? 0)
        : state.gamesWon[side];
  const pastGames: GameScore[] = isSingleGame
    ? []
    : matchOver
      ? hasScoreline
        ? games
        : []
      : games.slice(0, -1);
  const winnerName =
    winner === 'A' ? teamNames.a : winner === 'B' ? teamNames.b : null;
  const loserName =
    winner === 'A' ? teamNames.b : winner === 'B' ? teamNames.a : null;
  const endReason =
    state.endReason === 'walkover'
      ? 'walkover'
      : state.endReason === 'retirement'
        ? `${loserName} retired`
        : state.endReason === 'default'
          ? `${loserName} disqualified`
          : null;

  return (
    <div
      className={cn(
        'rounded-lg border bg-surface p-4 text-foreground',
        matchOver ? 'border-success/40' : 'border-border'
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <StatusBadge status={status} />
          <span className="truncate text-sm text-fg-muted">
            {getPreset(format.preset).displayName} ·{' '}
            {seriesLabel(format.gamesToWin)}
          </span>
        </span>
        {status === 'live' && (
          <span className="shrink-0 text-sm whitespace-nowrap text-fg-subtle">
            Game {games.length} · {current.a}–{current.b}
          </span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Side
          name={teamNames.a}
          score={showNumbers ? headline('a') : null}
          isWinner={matchOver && winner === 'A'}
          pips={isSingleGame ? null : [state.gamesWon.a, format.gamesToWin]}
          team="a"
        />
        <span className="text-sm text-fg-subtle">vs</span>
        <Side
          name={teamNames.b}
          score={showNumbers ? headline('b') : null}
          isWinner={matchOver && winner === 'B'}
          pips={isSingleGame ? null : [state.gamesWon.b, format.gamesToWin]}
          team="b"
        />
      </div>
      {matchOver && winnerName && (
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-sm">
          <Trophy className="size-3.5 text-success" />
          <span className="font-semibold">{winnerName}</span>
          {endReason && <span className="text-fg-muted">· {endReason}</span>}
        </p>
      )}
      {pastGames.length > 0 && (
        <ol className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-fg-muted tabular-nums">
          {pastGames.map((g, i) => (
            <li
              // Games are positional: G1, G2… never reorder.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              key={i}
              className="rounded border border-border bg-surface-2 px-1.5 py-0.5"
            >
              G{i + 1} {g.a}–{g.b}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: 'ready' | 'live' | 'final' }) {
  if (status === 'final') {
    return (
      <span className="shrink-0 rounded bg-success-soft px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] text-success uppercase">
        Final
      </span>
    );
  }
  if (status === 'live') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold tracking-[0.1em] text-live uppercase">
        <span className="size-1.5 animate-pulse-soft rounded-full bg-live" />
        Live
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded bg-surface-2 px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] text-fg-muted uppercase">
      Not started
    </span>
  );
}

function Side({
  name,
  score,
  isWinner,
  pips,
  team,
}: {
  name: string;
  score: number | null;
  isWinner: boolean;
  /** [games won, games to win], or null for a single game. */
  pips: [number, number] | null;
  team: 'a' | 'b';
}) {
  const isRight = team === 'b';
  return (
    <div className={cn(isRight && 'text-right')}>
      <div
        className={cn(
          'mb-0.5 truncate text-sm',
          isWinner ? 'font-semibold text-foreground' : 'text-fg-muted'
        )}
      >
        {name}
      </div>
      <div
        className={cn('score text-[40px]', score === null && 'text-fg-subtle')}
      >
        {score ?? '—'}
      </div>
      {pips && (
        <div className={cn('mt-1 flex gap-1', isRight && 'justify-end')}>
          {[...Array(pips[1]).keys()].map((slot) => (
            <span
              key={slot}
              className={cn(
                'size-1.5 rounded-full',
                slot >= pips[0]
                  ? 'bg-border-strong'
                  : team === 'a'
                    ? 'bg-team-a'
                    : 'bg-team-b'
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
