import { type RacquetState, type SideId, cardsShown } from '@sb/engine';
import { PenaltyCards } from '@sb/themes-react';
import { Flag } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';

// The rail beside a team's end of the court: its name, read bottom to top,
// the games it has won as pips, any penalty cards and, in tennis and padel,
// its games in the set. Decoration over the tap zones, so taps pass through.
// A name too long for its end is cut short: the rest of the rail keeps its room.

export type RailInfo = {
  side: SideId;
  name: string;
  gamesWon: number;
  gamesToWin: number;
  cards: RacquetState['cards']['a'];
  /** Games in the current set; tennis scoring only. */
  setGames: number | null;
  /** "Game point", "Match point"… while this team holds one. */
  point: string | null;
};

export function TeamRail({
  rail,
  showPoint = false,
  keycap,
  className,
  style,
}: {
  rail: RailInfo;
  /** Carry the game-point flag here (compact portrait has no room above). */
  showPoint?: boolean;
  keycap?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const isA = rail.side === 'A';
  const hasPoint = showPoint && rail.point;
  return (
    <div
      className={cn(
        'pointer-events-none flex flex-col items-center justify-center gap-3.5 *:shrink-0',
        isA ? 'text-team-a-text' : 'text-team-b-text',
        className
      )}
      style={style}
    >
      {keycap && <Keycap>{keycap}</Keycap>}
      <span
        className={cn(
          'flex min-h-0 shrink! rotate-180 items-center gap-1.5 text-sm font-bold [writing-mode:vertical-rl]',
          hasPoint &&
            (isA
              ? 'rounded-full bg-team-a-fill px-1 py-3 text-team-a-fill-foreground'
              : 'rounded-full bg-team-b-fill px-1 py-3 text-team-b-fill-foreground')
        )}
      >
        {hasPoint && (
          <Flag className="size-3.5 shrink-0 rotate-90" aria-hidden="true" />
        )}
        <span className="min-h-0 truncate">
          {hasPoint ? `${rail.point}, ${rail.name}` : rail.name}
        </span>
      </span>
      {rail.setGames !== null && (
        <span
          className="text-lg leading-none font-extrabold tabular-nums"
          title="Games in this set"
        >
          {rail.setGames}
        </span>
      )}
      <span className="flex flex-col gap-1.5" aria-hidden="true">
        {Array.from({ length: rail.gamesToWin }, (_, i) => (
          <span
            // Index as key: the n-th pip is the n-th game won
            key={i}
            className={cn(
              'size-2.5 rounded-full border-2 border-current',
              i < rail.gamesWon && 'bg-current'
            )}
          />
        ))}
      </span>
      <PenaltyCards cards={rail.cards} size="xs" className="flex-col" />
    </div>
  );
}

/** The rails' read-outs in one pill, for a layout that has no rails (a
 *  phone on its side): each team's games won as pips, its games in the set
 *  (tennis, padel) and any cards, the teams in the order they stand on the
 *  court. Nothing while there is nothing to show (a one-game match, no
 *  cards). */
export function RailTallies({
  rails,
  order,
  className,
}: {
  rails: Record<SideId, RailInfo>;
  order: readonly [SideId, SideId];
  className?: string;
}) {
  const [first, second] = order;
  const hasPips = rails.A.gamesToWin > 1;
  const hasSetGames = rails.A.setGames !== null;
  const hasCards =
    cardsShown(rails.A.cards).length + cardsShown(rails.B.cards).length > 0;
  if (!hasPips && !hasSetGames && !hasCards) return null;
  const side = (info: RailInfo, isFirst: boolean) => (
    <span
      className={cn(
        'flex items-center gap-1.5',
        !isFirst && 'flex-row-reverse',
        info.side === 'A' ? 'text-team-a-text' : 'text-team-b-text'
      )}
    >
      <PenaltyCards cards={info.cards} size="xs" />
      {hasPips && (
        <span
          className={cn('flex gap-1', !isFirst && 'flex-row-reverse')}
          aria-hidden="true"
        >
          {Array.from({ length: info.gamesToWin }, (_, i) => (
            <span
              // Index as key: the n-th pip is the n-th game won
              key={i}
              className={cn(
                'size-2 rounded-full border-[1.5px] border-current',
                i < info.gamesWon && 'bg-current'
              )}
            />
          ))}
        </span>
      )}
      {info.setGames !== null && (
        <span className="text-[15px] font-extrabold">{info.setGames}</span>
      )}
    </span>
  );
  return (
    <span
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-2 rounded-full bg-muted px-3 tabular-nums',
        className
      )}
      title={hasSetGames ? 'Games in this set, and sets won' : 'Games won'}
      aria-label={`${rails[first].name} ${rails[first].gamesWon}, ${rails[second].name} ${rails[second].gamesWon}${hasSetGames ? `; this set ${rails[first].setGames}–${rails[second].setGames}` : ''}`}
    >
      {side(rails[first], true)}
      <span className="text-muted-foreground">–</span>
      {side(rails[second], false)}
    </span>
  );
}
