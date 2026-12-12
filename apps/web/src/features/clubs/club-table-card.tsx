import { SPORTS, type SportId, sportLabel } from '@sb/sync';
import { SportMenu } from '@/features/new-match/sport-menu';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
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
  FORM_GAMES,
  rankMoves,
  type Period,
  periodDates,
  firstPeriodWith,
  periodEnd,
  periodStart,
  parseLocalDay,
  localDay,
  PERIOD_NAMES,
  periodText,
  gameUnit,
  tableShareText,
} from '@/lib/club-table';
import { cn } from '@/lib/utils';
import { dayLabel } from './club-results';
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
  // Doubles first: casual club play mostly is. A choice made on another sport
  // stands only where this one has results of that kind.
  const kind: Kind =
    (picked === 'singles' && hasSingles) || (picked === 'doubles' && hasDoubles)
      ? picked
      : hasDoubles || !hasSingles
        ? 'doubles'
        : 'singles';
  // Opened without a choice: this week (one night is too few games to rank
  // by), or the shortest period after it with results.
  const period: Period =
    view.period ??
    firstPeriodWith(
      ofSport
        .filter((r) => r.isDoubles === (kind === 'doubles'))
        .map((r) => r.endedAt),
      now,
      'week'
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
  const tableOptions = {
    sport,
    isDoubles: kind === 'doubles',
    since: periodStart(period, asOf),
    until: isPast ? periodEnd(period, asOf) : undefined,
  };
  const rows = clubTable(ofSport, club.players, tableOptions);
  const { since: movedSince, moves } = rankMoves(
    rows,
    ofSport,
    club.players,
    tableOptions
  );
  // The arrows, and the note saying what they compare, only when someone
  // moved.
  const hasMoves = !!movedSince && [...moves.values()].some(Boolean);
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
                // Opens on this table: its period, sport and kind.
                clubUrl(club.id, {
                  period,
                  on: period === 'all' ? undefined : localDay(asOf),
                  sport: played.length > 1 ? sport : undefined,
                  players: kind === 'singles' ? kind : undefined,
                })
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
          />
        </span>
      </div>
      <p className="-mt-1 flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
        {[
          periodDates(period, asOf),
          `Counted by ${gameUnit(sport)}s`,
          hasMoves && `▲▼ ${movesNote(movedSince, now)}`,
        ]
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
              {/* Wider when rank moves sit beside the ranks, so names keep
                  their full width. */}
              <TableHead
                className={cn(
                  'h-8 px-0 text-fg-muted',
                  hasMoves ? 'w-14' : 'w-8'
                )}
              >
                #
              </TableHead>
              <TableHead className="h-8 px-0 text-fg-muted">Player</TableHead>
              <TableHead className="h-8 w-15 px-0 text-fg-muted">
                <Tooltip>
                  <TooltipTrigger render={<span className="cursor-default" />}>
                    Form
                  </TooltipTrigger>
                  <TooltipContent>
                    Last {FORM_GAMES} {gameUnit(sport)}s, latest on the right
                  </TooltipContent>
                </Tooltip>
              </TableHead>
              <TableHead className="h-8 w-10 px-0 text-right text-fg-muted">
                Won
              </TableHead>
              <TableHead className="h-8 w-13 px-0 text-right text-fg-muted">
                Played
              </TableHead>
              <TableHead className="h-8 w-12 px-0 text-right text-fg-muted">
                Win %
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((row) => (
              <TableRow
                key={row.playerId}
                className="border-t border-b-0 border-border hover:bg-transparent"
              >
                <TableCell className="px-0 py-2">
                  <span className="flex items-center gap-1.5">
                    <RankMark rank={row.rank} />
                    {hasMoves && <RankMove move={moves.get(row.playerId)} />}
                  </span>
                </TableCell>
                <TableCell className="max-w-0 truncate px-0 py-2 pr-2 font-medium">
                  {row.name}
                </TableCell>
                <TableCell className="px-0 py-2">
                  <FormDots form={row.form} />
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

/** Gold, silver and bronze for the top three; a plain number after. */
const MEDAL_CLASSES: Record<number, string> = {
  1: 'bg-yellow-400/20 text-yellow-700 dark:text-yellow-300',
  2: 'bg-zinc-400/25 text-zinc-600 dark:text-zinc-200',
  3: 'bg-orange-700/20 text-orange-800 dark:text-orange-300',
};

function RankMark({ rank }: { rank: number }) {
  const medal = MEDAL_CLASSES[rank];
  return (
    <span
      className={cn(
        'inline-flex size-6 items-center justify-center rounded-full font-mono text-xs',
        medal ? cn('font-bold', medal) : 'text-fg-muted'
      )}
    >
      {rank}
    </span>
  );
}

/** A player's last games as dots, oldest first: filled for a win. */
function FormDots({ form }: { form: readonly boolean[] }) {
  return (
    <span
      className="flex items-center gap-[3px]"
      aria-label={`Last ${form.length}: ${form.map((won) => (won ? 'won' : 'lost')).join(', ')}`}
    >
      {form.map((won, index) => (
        <span
          // Index as key: positions in a short fixed run
          key={index}
          className={cn(
            'size-2 rounded-full',
            won ? 'bg-success' : 'bg-fg-muted/30'
          )}
        />
      ))}
    </span>
  );
}

/** What the arrows compare: "from the last game", "from today's games",
 *  "from the games on Thu 10 Dec". */
function movesNote(since: { day: Date } | 'last game', now: Date): string {
  if (since === 'last game') return 'from the last game';
  const label = dayLabel(since.day.toISOString(), now);
  return label === 'Today' || label === 'Yesterday'
    ? `from ${label.toLowerCase()}'s games`
    : `from the games on ${label}`;
}

/** A player's move in rank: ▲2, ▼1, or a dash when it held. Nothing for a
 *  player new that day. */
/** ▲2 or ▼1; nothing for a player in the same place. */
function RankMove({ move }: { move: number | undefined }) {
  if (!move) return null;
  const isUp = move > 0;
  return (
    <span
      className={cn(
        'shrink-0 font-mono text-[10px] font-bold',
        isUp ? 'text-success' : 'text-destructive'
      )}
      aria-label={`${isUp ? 'Up' : 'Down'} ${Math.abs(move)}`}
    >
      {isUp ? '▲' : '▼'}
      {Math.abs(move)}
    </span>
  );
}
