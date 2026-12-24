import { type RacquetState, type SideId, completedGames } from '@sb/engine';
import { SportIcon } from '@sb/themes-react';
import { Trophy } from 'lucide-react';
import type { SportId } from '@sb/sync';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

const SIDES = ['A', 'B'] as const;
const PAIR = ' / ';
const isPair = (name: string) => name.includes(PAIR);
/** On a phone, a name longer than this ("Arjun / Ravi" is 12) is a long one. */
const LONGEST_SHORT_NAME = 14;

/**
 * Teams, finished games and the live score, as on a TV graphic: one row per
 * team with its colour bar, the server's sport icon and the game columns.
 * Once over, the columns are the games and the winner carries a trophy. Names
 * give way to the scores, which are always whole: a long pair is on two
 * lines, and on a phone the names go above when there are too many games to
 * stand beside.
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
  const isPhone = useMediaQuery('(max-width: 639px)');
  // Between games the finished game is already in `past`, and a walkover
  // before the first rally leaves no game worth a column.
  const past = completedGames(state);
  const word = unit === 'set' ? 'Set' : 'Game';
  const hasLive = !state.matchOver && !state.betweenGames;
  const columns = past.length + (hasLive ? 1 : 0);
  // Three or more columns don't fit "Game 1" on a phone: number them, and
  // keep the word for screen readers.
  const isTight = columns > 2;
  // On a phone a name has room beside four games, the live one counting for
  // two; with more it goes above them.
  const isNameAbove = isPhone && past.length + (hasLive ? 2 : 0) > 4;
  // Long names wrap before the scores close up, and a pair's are smaller with
  // a partner on each line; short ones stay on their line while they can.
  const isLong =
    isPhone && SIDES.some((side) => names[side].length > LONGEST_SHORT_NAME);
  const isLongPair = isLong && SIDES.some((side) => isPair(names[side]));
  // What the scores need beside a name, in rem. The name gets the rest.
  const scoresWidth = isTight
    ? past.length * 2 + (hasLive ? 4.25 : 0)
    : past.length * 3.25 + (hasLive ? 5 : 0);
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
  const team = (side: SideId) => {
    const isServing = hasLive && state.servingSide === side;
    return (
      <span
        className={cn(
          'flex items-center gap-2 sm:gap-3',
          // Above, it fills its row without widening the columns under it.
          isNameAbove ? 'w-0 min-w-full' : !isLong && 'w-max'
        )}
        style={{
          maxWidth: isNameAbove
            ? undefined
            : `calc(100cqi - ${scoresWidth}rem)`,
        }}
      >
        <span
          className={cn(
            'h-9 w-1.5 shrink-0 rounded-full',
            side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
          )}
        />
        <TeamName
          name={names[side]}
          className={cn(
            'text-xl leading-tight sm:text-2xl sm:leading-tight',
            isLongPair && 'text-[clamp(0.875rem,4vw,1rem)] leading-5',
            isLongPair && !isNameAbove && isPair(names[side]) && 'flex-col'
          )}
        />
        {/* Room for it on both rows: a name mustn't rewrap with the serve. */}
        {hasLive && (
          <SportIcon
            sport={sport}
            className={cn(
              'size-5 shrink-0 sm:size-6',
              !isServing && 'invisible'
            )}
          />
        )}
        {isServing && <span className="sr-only">serving</span>}
        {state.matchOver && state.winner === side && (
          <Trophy
            className="size-5 shrink-0 text-success"
            aria-label="Winner"
          />
        )}
      </span>
    );
  };
  return (
    <section className="@container rounded-3xl bg-card px-5 py-4 text-card-foreground">
      <table className="w-full border-separate border-spacing-y-1">
        <thead>
          <tr className="text-sm text-muted-foreground">
            {!isNameAbove && (
              <th className="text-left font-normal">
                <span className="sr-only">Team</span>
              </th>
            )}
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
        {SIDES.map((side) => {
          const [own, other] =
            side === 'A' ? (['a', 'b'] as const) : (['b', 'a'] as const);
          return (
            <tbody key={side}>
              {isNameAbove && (
                <tr>
                  <th scope="rowgroup" colSpan={columns} className="text-left">
                    {team(side)}
                  </th>
                </tr>
              )}
              <tr>
                {!isNameAbove && (
                  <th scope="row" className="py-1 text-left">
                    {team(side)}
                  </th>
                )}
                {past.map((g, i) => (
                  <td
                    // Index as key: games are positional
                    key={i}
                    className={cn(
                      'text-center text-xl tabular-nums',
                      // Best of 9 or 11
                      columns > 7 && 'max-sm:text-sm',
                      g[own] > g[other] ? 'font-bold' : 'text-muted-foreground'
                    )}
                  >
                    {g[own]}
                  </td>
                ))}
                {hasLive && (
                  <td className="text-right font-sans text-5xl leading-none font-extrabold tabular-nums">
                    {current[side]}
                  </td>
                )}
              </tr>
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/**
 * "Arjun / Ravi" on one line where there's room, else a partner on each; one
 * player's name breaks at its spaces. Only a part wider than the whole line
 * is cut short.
 */
function TeamName({ name, className }: { name: string; className: string }) {
  const parts = isPair(name)
    ? name
        .split(PAIR)
        .map((partner, i, all) =>
          i < all.length - 1 ? `${partner} /` : partner
        )
    : name.split(' ');
  return (
    <span
      className={cn(
        // The gap is a space's width.
        'flex min-w-0 flex-wrap gap-x-[0.24em] font-bold',
        className
      )}
    >
      {parts.map((part, i) => (
        // Index as key: the parts are positional
        <span key={i} className="max-w-full truncate">
          {part}
        </span>
      ))}
    </span>
  );
}
