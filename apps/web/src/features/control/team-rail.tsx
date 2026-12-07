import type { RacquetState, SideId } from '@sb/engine';
import { PenaltyCards } from '@sb/themes-react';
import { Flag } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';

// The rail beside a team's end of the court: its name, read bottom to top,
// the games it has won as pips, any penalty cards and, in tennis and padel,
// its games in the set. Decoration over the tap zones, so taps pass through.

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
        'pointer-events-none flex flex-col items-center justify-center gap-3.5',
        isA ? 'text-team-a-text' : 'text-team-b-text',
        className
      )}
      style={style}
    >
      {keycap && <Keycap>{keycap}</Keycap>}
      <span
        className={cn(
          'flex rotate-180 items-center gap-1.5 text-sm font-bold whitespace-nowrap [writing-mode:vertical-rl]',
          hasPoint &&
            (isA
              ? 'rounded-full bg-team-a-fill px-1 py-3 text-team-a-fill-foreground'
              : 'rounded-full bg-team-b-fill px-1 py-3 text-team-b-fill-foreground')
        )}
      >
        {hasPoint && <Flag className="size-3.5 rotate-90" aria-hidden="true" />}
        {hasPoint ? `${rail.point}, ${rail.name}` : rail.name}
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
            // biome-ignore lint/suspicious/noArrayIndexKey: the n-th pip is the n-th game won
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
