import { type RacquetState, type SideId, completedGames } from '@sb/engine';
import { SportIcon } from '@sb/themes-react';
import { Trophy } from 'lucide-react';
import type { SportId } from '@sb/sync';
import { cn } from '@/lib/utils';

/**
 * Teams, finished games and the live score, as on a TV graphic: one row per
 * team with its colour bar, the server's sport icon and the game columns.
 * Once over, the columns are the games and the winner carries a trophy.
 */
export function ScoreCard({
  state,
  sport,
  unit,
  names,
  current,
  isSingleGame,
}: {
  state: RacquetState;
  sport: SportId;
  unit: string;
  names: Record<SideId, string>;
  /** The live score as displayed (tennis: 15, 30, Ad); ignored once over. */
  current: Record<SideId, string>;
  /** A one-game match: its only column needs no "Game 1". */
  isSingleGame?: boolean;
}) {
  // Between games the finished game is already in `past`, and a walkover
  // before the first rally leaves no game worth a column.
  const past = completedGames(state);
  const word = unit === 'set' ? 'Set' : 'Game';
  const hasLive = !state.matchOver && !state.betweenGames;
  // Three or more columns don't fit "Game 1" on a phone: number them, and
  // keep the word for screen readers.
  const isTight = past.length + (hasLive ? 1 : 0) > 2;
  const heading = (n: number) =>
    isSingleGame ? (
      <span className="sr-only">Score</span>
    ) : isTight ? (
      <>
        <span className="sr-only">{word} </span>
        {n}
      </>
    ) : (
      `${word} ${n}`
    );
  return (
    <section className="rounded-3xl bg-card px-5 py-4 text-card-foreground">
      <table className="w-full border-separate border-spacing-y-1">
        <thead>
          <tr className="text-sm text-muted-foreground">
            <th className="text-left font-normal">
              <span className="sr-only">Team</span>
            </th>
            {past.map((_, i) => (
              <th
                // Index as key: games are positional
                key={i}
                className="w-14 text-center font-normal whitespace-nowrap"
              >
                {heading(i + 1)}
              </th>
            ))}
            {hasLive && (
              <th className="w-20 text-right font-normal whitespace-nowrap">
                {heading(state.games.length)}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {(['A', 'B'] as const).map((side) => {
            const k = side === 'A' ? 'a' : 'b';
            const isServing = hasLive && state.servingSide === side;
            const isWinner = state.matchOver && state.winner === side;
            return (
              <tr key={side}>
                <th scope="row" className="py-1 text-left">
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'h-9 w-1.5 shrink-0 rounded-full',
                        side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
                      )}
                    />
                    <span className="truncate text-xl font-bold sm:text-2xl">
                      {names[side]}
                    </span>
                    {isServing && (
                      <>
                        <SportIcon sport={sport} className="size-6 shrink-0" />
                        <span className="sr-only">serving</span>
                      </>
                    )}
                    {isWinner && (
                      <Trophy
                        className="size-5 shrink-0 text-success"
                        aria-label="Winner"
                      />
                    )}
                  </span>
                </th>
                {past.map((g, i) => {
                  const won = g[k] > g[k === 'a' ? 'b' : 'a'];
                  return (
                    <td
                      // Index as key: games are positional
                      key={i}
                      className={cn(
                        'text-center text-xl tabular-nums',
                        won ? 'font-bold' : 'text-muted-foreground'
                      )}
                    >
                      {g[k]}
                    </td>
                  );
                })}
                {hasLive && (
                  <td className="text-right font-sans text-5xl leading-none font-extrabold tabular-nums">
                    {current[side]}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
