import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/user-avatar';
import type { ClubLink } from '@/data/club-members';
import { ordinal } from '@/lib/club-player-stats';
import {
  type Period,
  PERIOD_NAMES,
  type TableRow as LeaderboardRow,
} from '@/lib/club-table';
import { RankMove } from './leaderboard-marks';

/**
 * The signed-in player's place on the leaderboard above it, with their sheet
 * one tap away; or, when they haven't played in the period, the shortest one
 * they have. Nothing when they've never played this sport and kind here.
 */
export function MySpot({
  link,
  row,
  count,
  move,
  missed,
  nextPeriod,
  onStats,
  onPeriod,
}: {
  link: ClubLink;
  /** Their row in the table on screen, if they're in it. */
  row: LeaderboardRow | undefined;
  /** Players on the leaderboard. */
  count: number;
  move: number | undefined;
  /** What to say when they're not in the table: "You haven't played this
   *  week", or "You didn't play then" under a shared link's earlier dates. */
  missed: string;
  /** Where they have games, counted to today (Show clears a shared link's
   *  day), when not in this table; null when nowhere. */
  nextPeriod: Period | null;
  onStats: () => void;
  onPeriod: (period: Period) => void;
}) {
  if (!row && !nextPeriod) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-brand/20 bg-brand-soft py-1.5 pr-1.5 pl-2.5">
      <UserAvatar
        name={link.displayName}
        src={link.avatarUrl}
        size="sm"
        className="size-7 shrink-0 max-sm:hidden"
      />
      {row ? (
        <>
          <p className="flex min-w-0 flex-1 items-baseline gap-1.5 text-sm whitespace-nowrap">
            <span className="font-semibold">
              You're {ordinal(row.rank)} of {count}
            </span>
            <RankMove move={move} />
            <span className="min-w-0 truncate text-fg-muted">
              · {row.won}–{row.played - row.won} · {row.winPercent}%
            </span>
          </p>
          <Button size="sm" className="h-8 shrink-0 px-3" onClick={onStats}>
            My stats
          </Button>
        </>
      ) : (
        nextPeriod && (
          <>
            <p className="min-w-0 flex-1 truncate text-sm text-fg-muted">
              {missed}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 shrink-0 px-3"
              onClick={() => onPeriod(nextPeriod)}
            >
              Show {PERIOD_NAMES[nextPeriod].toLowerCase()}
            </Button>
          </>
        )
      )}
    </div>
  );
}
