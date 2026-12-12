import { SPORTS, type SportId, sportLabel } from '@sb/sync';
import { SportMenu } from '@/features/new-match/sport-menu';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Club } from '@/data/clubs';
import {
  type ClubResult,
  clubTable,
  type Count,
  type Period,
  periodDates,
  firstPeriodWith,
  periodEnd,
  periodStart,
  parseLocalDay,
  localDay,
  PERIOD_NAMES,
  periodText,
  countNoun,
  gameUnit,
  tableShareText,
} from '@/lib/club-table';
import { cn } from '@/lib/utils';
import { clubUrl } from './club-urls';
import type { ClubView, SetClubView } from './club-view';
import { EMPTY, KINDS, type Kind, PeriodFilter } from './period-filter';
import { shareText } from './share-text';

/** The leaderboard: games won, then win %, per player; today, this week, this month
 *  or all time, one sport at a time. Share sends what's on screen. */
export function ClubTableCard({
  club,
  results,
  now,
  view,
  onView,
}: {
  club: Club;
  results: readonly ClubResult[];
  now: Date;
  view: ClubView;
  onView: SetClubView;
}) {
  // The sports with results, so one the club stopped playing keeps its table.
  const played = SPORTS.filter((s) => results.some((r) => r.sport === s.id));
  const pickedSport = view.sport;
  const sport: SportId =
    played.find((s) => s.id === pickedSport)?.id ??
    played.find((s) => club.sports.includes(s.id))?.id ??
    played[0]?.id ??
    club.sports[0] ??
    'badminton';
  const ofSport = results.filter((r) => r.sport === sport);
  const hasDoubles = ofSport.some((r) => r.isDoubles);
  const hasSingles = ofSport.some((r) => !r.isDoubles);
  const picked = view.players;
  // Games or matches tell apart only where some were best of 3 or more.
  const hasMatches = ofSport.some((r) => r.isMultiGame);
  const count: Count = hasMatches ? (view.count ?? 'games') : 'games';
  // Doubles first: casual club play mostly is. A choice made on another sport
  // stands only where this one has results of that kind.
  const kind: Kind =
    (picked === 'singles' && hasSingles) || (picked === 'doubles' && hasDoubles)
      ? picked
      : hasDoubles || !hasSingles
        ? 'doubles'
        : 'singles';
  // Opened without a choice: the shortest period this table has results in.
  const period: Period =
    view.period ??
    firstPeriodWith(
      ofSport
        .filter((r) => r.isDoubles === (kind === 'doubles'))
        .map((r) => r.endedAt),
      now
    );
  // A shared link pins the period to the day it was shared: past, it shows
  // that period's table, with a way back to the current one.
  const sharedOn = view.on ? parseLocalDay(view.on) : null;
  const isPast =
    !!sharedOn &&
    period !== 'all' &&
    periodStart(period, sharedOn)?.getTime() !==
      periodStart(period, now)?.getTime();
  const asOf = isPast && sharedOn ? sharedOn : now;
  const rows = clubTable(ofSport, club.players, {
    sport,
    isDoubles: kind === 'doubles',
    since: periodStart(period, asOf),
    until: isPast ? periodEnd(period, asOf) : undefined,
    count,
  });
  const heading = [
    periodText(period, asOf),
    played.length > 1 ? sportLabel(sport) : null,
    KINDS.find((k) => k.value === kind)?.label,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-labelledby="club-table"
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="club-table" className="text-lg font-semibold">
          Leaderboard
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Share leaderboard"
          title="Share leaderboard"
          className="rounded-full"
          disabled={!rows.length}
          onClick={() =>
            void shareText(
              tableShareText(
                sport,
                club.name,
                heading,
                rows,
                // Opens on this table: its period, sport, kind and count.
                clubUrl(club.id, {
                  period,
                  on: period === 'all' ? undefined : localDay(asOf),
                  sport: played.length > 1 ? sport : undefined,
                  players: kind === 'singles' ? kind : undefined,
                  count: count === 'matches' ? count : undefined,
                }),
                count
              ),
              'Leaderboard'
            )
          }
        >
          <Share2 />
        </Button>
      </div>
      {/* The sport on the left, the period (and doubles or singles) on the
          right. */}
      <div className="flex items-center gap-2">
        {played.length > 1 && (
          <SportMenu
            value={sport}
            options={played.map((s) => s.id)}
            onChange={(next) => onView({ sport: next })}
          />
        )}
        <span className="ml-auto">
          <PeriodFilter
            period={period}
            onPeriod={(next) => onView({ period: next, on: undefined })}
            kind={hasDoubles && hasSingles ? kind : null}
            onKind={(next) => onView({ players: next })}
            count={hasMatches ? count : undefined}
            onCount={(next) => onView({ count: next })}
            unit={gameUnit(sport)}
          />
        </span>
      </div>
      <p className="-mt-1 flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
        {[periodDates(period, asOf), `Counted by ${countNoun(sport, count)}`]
          .filter(Boolean)
          .join(' · ')}
        {isPast && (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => onView({ on: undefined })}
          >
            Show {PERIOD_NAMES[period].toLowerCase()}
          </Button>
        )}
      </p>
      {rows.length ? (
        <Table>
          <TableHeader className="text-xs [&_tr]:border-0">
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-8 w-8 px-0 text-fg-muted">#</TableHead>
              <TableHead className="h-8 px-0 text-fg-muted">Player</TableHead>
              <TableHead className="h-8 w-14 px-0 text-right text-fg-muted">
                Won
              </TableHead>
              <TableHead className="h-8 w-14 px-0 text-right text-fg-muted">
                Played
              </TableHead>
              <TableHead className="h-8 w-14 px-0 text-right text-fg-muted">
                Win %
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((row, index) => (
              <TableRow
                key={row.playerId}
                className="border-t border-b-0 border-border hover:bg-transparent"
              >
                <TableCell
                  className={cn(
                    'px-0 py-2 font-mono text-fg-muted',
                    index === 0 && 'font-bold text-brand'
                  )}
                >
                  {index + 1}
                </TableCell>
                <TableCell className="max-w-0 truncate px-0 py-2 font-medium">
                  {row.name}
                </TableCell>
                <TableCell className="px-0 py-2 text-right font-mono font-semibold">
                  {row.won}
                </TableCell>
                <TableCell className="px-0 py-2 text-right font-mono text-fg-muted">
                  {row.played}
                </TableCell>
                <TableCell className="px-0 py-2 text-right font-mono text-fg-muted">
                  {row.winPercent}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="py-6 text-center text-sm text-fg-muted">
          {EMPTY[period]}
        </p>
      )}
    </section>
  );
}
