import { SPORTS, type SportId, sportLabel } from '@sb/sync';
import { SportMenu } from '@/features/new-match/sport-menu';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Club } from '@/data/clubs';
import {
  type ClubResult,
  clubTable,
  type Count,
  type Period,
  periodDates,
  periodStart,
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
  const period: Period = view.period ?? 'today';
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
  const count: Count = view.count ?? 'games';
  // Doubles first: casual club play mostly is. A choice made on another sport
  // stands only where this one has results of that kind.
  const kind: Kind =
    (picked === 'singles' && hasSingles) || (picked === 'doubles' && hasDoubles)
      ? picked
      : hasDoubles || !hasSingles
        ? 'doubles'
        : 'singles';
  const rows = clubTable(ofSport, club.players, {
    sport,
    isDoubles: kind === 'doubles',
    since: periodStart(period, now),
    count,
  });
  const heading = [
    periodText(period, now),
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
                clubUrl(club.id),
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
            onPeriod={(next) => onView({ period: next })}
            kind={hasDoubles && hasSingles ? kind : null}
            onKind={(next) => onView({ players: next })}
            count={count}
            onCount={(next) => onView({ count: next })}
            unit={gameUnit(sport)}
          />
        </span>
      </div>
      <p className="-mt-1 text-xs text-fg-muted">
        {[periodDates(period, now), `Counted by ${countNoun(sport, count)}`]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {rows.length ? (
        <table className="w-full text-sm">
          <thead className="text-xs text-fg-muted">
            <tr>
              <th className="w-8 py-1 text-left font-medium">#</th>
              <th className="py-1 text-left font-medium">Player</th>
              <th className="w-14 py-1 text-right font-medium">Won</th>
              <th className="w-14 py-1 text-right font-medium">Played</th>
              <th className="w-14 py-1 text-right font-medium">Win %</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((row, index) => (
              <tr key={row.playerId} className="border-t border-border">
                <td
                  className={cn(
                    'py-2 font-mono text-fg-muted',
                    index === 0 && 'font-bold text-brand'
                  )}
                >
                  {index + 1}
                </td>
                <td className="truncate py-2 font-medium">{row.name}</td>
                <td className="py-2 text-right font-mono font-semibold">
                  {row.won}
                </td>
                <td className="py-2 text-right font-mono text-fg-muted">
                  {row.played}
                </td>
                <td className="py-2 text-right font-mono text-fg-muted">
                  {row.winPercent}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="py-6 text-center text-sm text-fg-muted">
          {EMPTY[period]}
        </p>
      )}
    </section>
  );
}

/** The table's filters in one menu: the period, and doubles or singles
 *  when the sport has results of both (`kind` null otherwise). */
