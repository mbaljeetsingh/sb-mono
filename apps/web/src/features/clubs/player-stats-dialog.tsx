import type { SportId } from '@sb/sync';
import type { ReactNode } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ordinal,
  type PlayerStats,
  type PlayerTally,
} from '@/lib/club-player-stats';
import { gameUnit, type TableRow as LeaderboardRow } from '@/lib/club-table';
import { cn } from '@/lib/utils';
import { dayLabel } from './club-results';
import { FormDots } from './leaderboard-marks';

const many = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const record = (t: { played: number; won: number }) =>
  `${t.won}–${t.played - t.won}`;

/**
 * A leaderboard player's sheet, over the games their row counts: record,
 * win rate and current run; form; close games, biggest win, best partner
 * and the side they find hardest; then each partner (doubles) or opponent
 * (singles).
 */
export function PlayerStatsDialog({
  row,
  count,
  scope,
  sport,
  isDoubles,
  stats,
  now,
  linkRow,
  onOpenChange,
}: {
  row: LeaderboardRow;
  /** Players on the leaderboard. */
  count: number;
  /** What the leaderboard shows: "This week · Doubles". */
  scope: string;
  sport: SportId;
  isDoubles: boolean;
  stats: PlayerStats;
  now: Date;
  /** Whose account the name is linked to, when it is or can be. */
  linkRow?: ReactNode;
  onOpenChange: (open: boolean) => void;
}) {
  const unit = gameUnit(sport);
  const { streak, close, biggestWin, best, hardest } = stats;
  const people = isDoubles ? stats.partners : stats.opponents;
  return (
    <ResponsiveDialog
      open
      onOpenChange={onOpenChange}
      title={row.name}
      description={`${ordinal(row.rank)} of ${count} · ${scope}`}
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[70dvh] flex-col gap-5 overflow-y-auto px-6"
    >
      {linkRow}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2">
          <Figure value={record(stats)} label="Won–lost" />
          <Figure value={`${row.winPercent}%`} label="Win %" />
          <Figure
            value={streak ? `${streak.isWin ? 'W' : 'L'}${streak.length}` : '–'}
            label="Streak"
            className={
              streak ? (streak.isWin ? 'text-success' : 'text-destructive') : ''
            }
          />
        </div>
        <p className="text-sm text-fg-muted">
          {many(stats.played, unit)}
          {stats.days > 1 && ` on ${stats.days} days`}
        </p>
      </div>

      <section aria-labelledby="player-form" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="player-form" className="text-sm font-semibold">
            Form
          </h3>
          <span className="text-xs text-fg-muted">
            Last {many(stats.form.length, unit)}, latest on the right
          </span>
        </div>
        <FormDots form={stats.form} size="md" />
      </section>

      {(close?.played || biggestWin || best || hardest) && (
        <dl className="flex flex-col divide-y divide-border border-y border-border">
          {!!close?.played && (
            <Fact label={`Close ${unit}s`}>
              Won {close.won} of {close.played}
            </Fact>
          )}
          {biggestWin && (
            <Fact
              label="Biggest win"
              detail={`v ${biggestWin.opponents} · ${dayLabel(biggestWin.endedAt, now)}`}
            >
              <span className="font-mono">
                {biggestWin.mine}–{biggestWin.theirs}
              </span>
              {biggestWin.partner && ` with ${biggestWin.partner}`}
            </Fact>
          )}
          {best && (
            <Fact label="Best partner">
              <Tallied tally={best} />
            </Fact>
          )}
          {hardest && (
            <Fact label={isDoubles ? 'Hardest pair' : 'Hardest opponent'}>
              <Tallied tally={hardest} />
            </Fact>
          )}
        </dl>
      )}

      {people.length > 0 && (
        <section
          aria-labelledby="player-people"
          className="flex flex-col gap-1"
        >
          <h3 id="player-people" className="text-sm font-semibold">
            {isDoubles ? 'Partners' : 'Opponents'}
          </h3>
          <PeopleTable people={people} />
        </section>
      )}
    </ResponsiveDialog>
  );
}

function Figure({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-muted/60 px-2 py-3">
      <span
        className={cn(
          'font-mono text-xl font-semibold tabular-nums',
          className
        )}
      >
        {value}
      </span>
      <span className="text-xs text-fg-muted">{label}</span>
    </div>
  );
}

function Fact({
  label,
  detail,
  children,
}: {
  label: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sm text-fg-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col items-end text-right text-sm font-medium">
        <span>{children}</span>
        {detail && (
          <span className="text-xs font-normal text-fg-muted">{detail}</span>
        )}
      </dd>
    </div>
  );
}

/** "Amit · 4–0". */
function Tallied({ tally }: { tally: PlayerTally }) {
  return (
    <>
      {tally.name}
      <span className="font-normal text-fg-muted"> · </span>
      <span className="font-mono">{record(tally)}</span>
    </>
  );
}

function PeopleTable({ people }: { people: readonly PlayerTally[] }) {
  return (
    <Table>
      <TableHeader className="text-xs [&_tr]:border-0">
        <TableRow className="hover:bg-transparent">
          <TableHead className="h-8 px-0 text-fg-muted">Player</TableHead>
          <TableHead className="h-8 w-16 px-0 text-right text-fg-muted">
            Won–lost
          </TableHead>
          <TableHead className="h-8 w-14 px-0 text-right text-fg-muted">
            Win %
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {people.map((person) => (
          <TableRow
            key={person.ids.join(' ')}
            className="border-t border-b-0 border-border hover:bg-transparent"
          >
            <TableCell className="max-w-0 truncate px-0 py-2 pr-2 font-medium">
              {person.name}
            </TableCell>
            <TableCell className="px-0 py-2 text-right font-mono">
              {record(person)}
            </TableCell>
            <TableCell className="px-0 py-2 text-right font-mono text-fg-muted">
              {Math.round((person.won / person.played) * 100)}%
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
