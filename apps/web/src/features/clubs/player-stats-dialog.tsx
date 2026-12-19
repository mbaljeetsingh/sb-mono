import type { SportId } from '@sb/sync';
import { type ReactNode, useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ClubPlayer } from '@/lib/club-players';
import {
  ordinal,
  playerStats,
  type PlayerTally,
} from '@/lib/club-player-stats';
import {
  type ClubResult,
  gameUnit,
  type TableRow as LeaderboardRow,
  type TableOptions,
} from '@/lib/club-table';
import { dayLabel } from './club-results';
import { FormLetters } from './leaderboard-marks';

const many = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const record = (t: { played: number; won: number }) =>
  `${t.won}–${t.played - t.won}`;

const percent = (t: { played: number; won: number }) =>
  t.played ? Math.round((t.won / t.played) * 100) : 0;

/** What the sheet counts: the table's kind, the other one, or both. */
type Shown = 'all' | 'doubles' | 'singles';
const SHOWN: { value: Shown; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'doubles', label: 'Doubles' },
  { value: 'singles', label: 'Singles' },
];

/**
 * A leaderboard player's sheet, over the games their row counts: record,
 * win rate and current run; form; close games, biggest win, best partner
 * and the side they find hardest; then each partner (doubles) or opponent
 * (singles). Where the sport has both, it can count the other kind, or all
 * their games (the table itself keeps the two apart: one ladder each).
 */
export function PlayerStatsDialog({
  row,
  count,
  scope,
  sport,
  results,
  players,
  options,
  hasBoth,
  now,
  linkRow,
  onOpenChange,
}: {
  row: LeaderboardRow;
  /** Players on the leaderboard. */
  count: number;
  /** The period and sport the leaderboard shows: "This week · Badminton". */
  scope: string;
  sport: SportId;
  /** The sport's results; `options` picks the games. */
  results: readonly ClubResult[];
  players: readonly ClubPlayer[];
  /** The leaderboard's: its kind is where the sheet opens. */
  options: TableOptions & { isDoubles: boolean };
  /** The sport has doubles and singles results: the sheet can switch. */
  hasBoth: boolean;
  now: Date;
  /** Whose account the name is linked to, when it is or can be. */
  linkRow?: ReactNode;
  onOpenChange: (open: boolean) => void;
}) {
  const tableKind: Shown = options.isDoubles ? 'doubles' : 'singles';
  const [picked, setShown] = useState<Shown>(tableKind);
  // Only while there is a choice: once the sport's last game of the other
  // kind is gone, back to the table's.
  const shown = hasBoth ? picked : tableKind;
  const isAll = shown === 'all';
  const isDoubles = shown === 'doubles';
  const statsFor = (kind: Shown) =>
    playerStats(results, players, row.playerId, {
      ...options,
      isDoubles: kind === 'all' ? undefined : kind === 'doubles',
    });
  const stats = statsFor(shown);
  // All: how the games split, each kind's own record.
  const split = isAll
    ? { doubles: statsFor('doubles'), singles: statsFor('singles') }
    : null;
  const unit = gameUnit(sport);
  const { close, biggestWin, best } = stats;
  // All mixes pairs and single opponents: no hardest side, no table.
  const hardest = isAll ? null : stats.hardest;
  const people = isAll ? [] : isDoubles ? stats.partners : stats.opponents;
  const kindLabel = SHOWN.find((k) => k.value === shown)?.label;
  // The rank is the table's: only for the kind it ranks.
  const description = [
    shown === tableKind ? `${ordinal(row.rank)} of ${count}` : null,
    scope,
    isAll ? 'All games' : kindLabel,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ResponsiveDialog
      open
      onOpenChange={onOpenChange}
      title={row.name}
      description={description}
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[70dvh] flex-col gap-5 overflow-y-auto px-6"
    >
      {linkRow}
      {hasBoth && (
        <ToggleGroup
          aria-label="Games counted"
          variant="outline"
          deselectable={false}
          spacing={0}
          value={[shown]}
          onValueChange={(v: string[]) => v[0] && setShown(v[0] as Shown)}
          className="w-full"
        >
          {SHOWN.map((k) => (
            <ToggleGroupItem key={k.value} value={k.value} className="flex-1">
              {k.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {stats.played === 0 ? (
        <p className="py-4 text-center text-sm text-fg-muted">
          No {kindLabel?.toLowerCase()} {unit}s in this period.
        </p>
      ) : (
        <PlayerNumbers
          stats={stats}
          split={split}
          unit={unit}
          isDoubles={isDoubles}
          close={close}
          biggestWin={biggestWin}
          best={best}
          hardest={hardest}
          people={people}
          now={now}
        />
      )}
    </ResponsiveDialog>
  );
}

type Stats = ReturnType<typeof playerStats>;

function PlayerNumbers({
  stats,
  split,
  unit,
  isDoubles,
  close,
  biggestWin,
  best,
  hardest,
  people,
  now,
}: {
  stats: Stats;
  split: { doubles: Stats; singles: Stats } | null;
  unit: string;
  isDoubles: boolean;
  close: Stats['close'];
  biggestWin: Stats['biggestWin'];
  best: Stats['best'];
  hardest: Stats['hardest'];
  people: PlayerTally[];
  now: Date;
}) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Figure value={record(stats)} label="Won–lost" />
        <Figure value={`${percent(stats)}%`} label="Win %" />
        <Figure
          value={String(stats.days)}
          label={stats.days === 1 ? 'Day played' : 'Days played'}
        />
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
        <FormLetters form={stats.form} size="md" />
      </section>

      {(split || close?.played || biggestWin || best || hardest) && (
        <dl className="flex flex-col divide-y divide-border border-y border-border">
          {split &&
            (['doubles', 'singles'] as const).map(
              (kind) =>
                split[kind].played > 0 && (
                  <Fact
                    key={kind}
                    label={kind === 'doubles' ? 'Doubles' : 'Singles'}
                  >
                    <span className="font-mono">{record(split[kind])}</span>
                    {` · ${percent(split[kind])}%`}
                  </Fact>
                )
            )}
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
    </>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-muted/60 px-2 py-3">
      <span className="font-mono text-xl font-semibold tabular-nums">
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
