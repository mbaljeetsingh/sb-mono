import { SPORTS, type SportId, sportLabel } from '@sb/sync';
import { SportMenu } from '@/features/new-match/sport-menu';
import { Share2 } from 'lucide-react';
import { useEffect } from 'react';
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
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/user-avatar';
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
import { FormLetters, RankMark, RankMove } from './leaderboard-marks';
import { MySpot } from './my-spot';
import { EMPTY, KINDS, type Kind, PeriodFilter } from './period-filter';
import { PlayerLinkRow } from './player-link-row';
import { PlayerStatsDialog } from './player-stats-dialog';
import type { ClubLinks } from './use-club-links';
import type { ClubLink } from '@/data/club-members';
import { shareText } from './share-text';

/** The leaderboard: games won, then win %, per player; today, this week, this month
 *  or all time, one sport at a time. Share sends what's on screen. */
export function ClubTableCard({
  club,
  isOwner,
  clubLinks,
  results,
  now,
  view,
  onView,
}: {
  club: Club;
  isOwner: boolean;
  clubLinks: ClubLinks;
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
  const kindLabel = KINDS.find((k) => k.value === kind)?.label;
  const heading = [
    periodText(period, asOf),
    played.length > 1 ? sportLabel(sport) : null,
    kindLabel,
  ]
    .filter(Boolean)
    .join(' · ');
  // A player's sheet, open while the URL names them, over this table's games.
  const statsRow = view.player
    ? rows.find((row) => row.playerId === view.player)
    : undefined;
  // A player not in this table (a link from another period) closes it for
  // good, so it can't open by itself when a filter brings them back.
  const isPlayerGone = !!view.player && !statsRow;
  // The signed-in player's name here, their row, and where else they played
  // this sport and kind when it's not in this period.
  const me = clubLinks.me;
  const myRow = me
    ? rows.find((row) => row.playerId === me.playerId)
    : undefined;
  const myPlayedAt = me
    ? ofSport
        .filter(
          (r) =>
            r.isDoubles === (kind === 'doubles') &&
            Object.values(r.slots).includes(me.playerId)
        )
        .map((r) => r.endedAt)
    : [];
  // Counted to today, whatever day a shared link pins: its Show button
  // clears that day.
  const myNextPeriod = myPlayedAt.length
    ? firstPeriodWith(myPlayedAt, now, period)
    : null;
  const myMissed = isPast
    ? "You didn't play then"
    : `You haven't played ${PERIOD_NAMES[period].toLowerCase()}`;
  // One sport: the period sits beside the title; more: the sport menu and it
  // take a row of their own.
  const isOneSport = played.length <= 1;
  const filter = (
    <PeriodFilter
      period={period}
      onPeriod={(next) => onView({ period: next, on: undefined })}
      kind={hasDoubles && hasSingles ? kind : null}
      onKind={(next) => onView({ players: next })}
    />
  );
  useEffect(() => {
    if (isPlayerGone) onView({ player: undefined });
  }, [isPlayerGone, onView]);

  return (
    <section
      aria-labelledby="club-table"
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="club-table" className="text-lg font-semibold">
          Leaderboard
        </h2>
        <span className="flex items-center gap-1">
          {isOneSport && filter}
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
        </span>
      </div>
      {/* The sport on the left, the period (and doubles or singles) on the
          right. */}
      {!isOneSport && (
        <div className="flex items-center gap-2">
          <SportMenu
            value={sport}
            options={played.map((s) => s.id)}
            onChange={(next) => onView({ sport: next })}
          />
          <span className="ml-auto">{filter}</span>
        </div>
      )}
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
      {me && (
        <MySpot
          link={me}
          row={myRow}
          count={rows.length}
          move={hasMoves ? moves.get(me.playerId) : undefined}
          missed={myMissed}
          // An empty table already says nobody played.
          nextPeriod={rows.length ? myNextPeriod : null}
          onStats={() => onView({ player: me.playerId })}
          onPeriod={(next) => onView({ period: next, on: undefined })}
        />
      )}
      {rows.length ? (
        // Rows run to the card's edges, so the signed-in player's tint spans
        // the card; the first and last cells keep the card's inset.
        <div className="-mx-4 sm:-mx-5">
          <Table>
            <TableHeader className="text-xs [&_tr]:border-0">
              <TableRow className="hover:bg-transparent">
                {/* Wider when rank moves sit beside the ranks, so names keep
                  their full width. */}
                <TableHead
                  className={cn(
                    'h-8 px-0 text-fg-muted',
                    EDGE_START,
                    hasMoves ? 'w-18 sm:w-19' : 'w-12 sm:w-13'
                  )}
                >
                  #
                </TableHead>
                <TableHead className="h-8 px-0 text-fg-muted">Player</TableHead>
                {/* Form sits with the numbers; spare width stays with names. */}
                <TableHead className="h-8 w-18 px-0 pr-3 text-right text-fg-muted">
                  <Tooltip>
                    <TooltipTrigger
                      render={<span className="cursor-default" />}
                    >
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
                <TableHead
                  className={cn(
                    'h-8 w-16 px-0 text-right text-fg-muted sm:w-17',
                    EDGE_END
                  )}
                >
                  Win %
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {rows.map((row) => (
                <TableRow
                  key={row.playerId}
                  // The whole row opens the player's sheet; their name is the
                  // button keyboards and screen readers reach.
                  onClick={() => onView({ player: row.playerId })}
                  className={cn(
                    'cursor-pointer border-t border-b-0 border-border',
                    row.playerId === me?.playerId
                      ? 'bg-brand-soft hover:bg-brand-soft'
                      : 'hover:bg-muted/40'
                  )}
                >
                  <TableCell className={cn('px-0 py-2', EDGE_START)}>
                    <span className="flex items-center gap-1.5">
                      <RankMark rank={row.rank} />
                      {hasMoves && <RankMove move={moves.get(row.playerId)} />}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-0 px-0 py-2 pr-2 font-medium">
                    <PlayerName
                      name={row.name}
                      link={clubLinks.byPlayer.get(row.playerId)}
                      isMe={row.playerId === me?.playerId}
                    />
                  </TableCell>
                  <TableCell className="px-0 py-2 pr-3">
                    <span className="flex justify-end">
                      <FormLetters form={row.form} />
                    </span>
                  </TableCell>
                  <TableCell className="px-0 py-2 text-right font-mono font-semibold">
                    {row.won}
                  </TableCell>
                  <TableCell className="px-0 py-2 text-right font-mono text-fg-muted">
                    {row.played}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'px-0 py-2 text-right font-mono text-fg-muted',
                      EDGE_END
                    )}
                  >
                    {row.winPercent}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-fg-muted">
          {EMPTY[period]}
        </p>
      )}
      {statsRow && (
        <PlayerStatsDialog
          key={statsRow.playerId}
          row={statsRow}
          count={rows.length}
          scope={[
            isPast ? periodDates(period, asOf) : PERIOD_NAMES[period],
            played.length > 1 ? sportLabel(sport) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          sport={sport}
          results={ofSport}
          players={club.players}
          options={tableOptions}
          hasBoth={hasDoubles && hasSingles}
          now={now}
          linkRow={
            <StatsLinkRow
              club={club}
              isOwner={isOwner}
              clubLinks={clubLinks}
              playerId={statsRow.playerId}
              name={statsRow.name}
            />
          }
          onOpenChange={(isOpen) => {
            if (!isOpen) onView({ player: undefined });
          }}
        />
      )}
    </section>
  );
}

/** The card's inset (`p-4 sm:p-5`), kept by the leaderboard's first and last
 *  cells now that its rows run to the card's edges. */
const EDGE_START = 'pl-4 sm:pl-5';
const EDGE_END = 'pr-4 sm:pr-5';

/** What the arrows compare: "from the last game", "from today's games",
 *  "from the games on Thu 10 Dec". */
function movesNote(since: { day: Date } | 'last game', now: Date): string {
  if (since === 'last game') return 'from the last game';
  const label = dayLabel(since.day.toISOString(), now);
  return label === 'Today' || label === 'Yesterday'
    ? `from ${label.toLowerCase()}'s games`
    : `from the games on ${label}`;
}

/** A leaderboard name, with the linked account's avatar: the button that
 *  opens the player's sheet (the row takes the tap too). */
function PlayerName({
  name,
  link,
  isMe,
}: {
  name: string;
  link: ClubLink | undefined;
  /** The signed-in player's own name. */
  isMe: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {link && (
        <UserAvatar
          name={link.displayName}
          src={link.avatarUrl}
          size="sm"
          className="size-5 shrink-0"
        />
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        className="min-w-0 truncate rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {name}
      </button>
      {isMe && (
        // Phones keep the column for the name; the row's tint marks it.
        <Badge variant="secondary" className="shrink-0 max-sm:hidden">
          You
        </Badge>
      )}
    </span>
  );
}

/** The sheet's link row: the owner or the player unlinks; the owner links
 *  their own name. */
function StatsLinkRow({
  club,
  isOwner,
  clubLinks,
  playerId,
  name,
}: {
  club: Club;
  isOwner: boolean;
  clubLinks: ClubLinks;
  playerId: string;
  name: string;
}) {
  const link = clubLinks.byPlayer.get(playerId);
  return (
    <PlayerLinkRow
      link={link}
      canUnlink={!!link && (isOwner || link.isMe)}
      canClaim={isOwner && !clubLinks.me}
      isBusy={clubLinks.isBusy}
      onUnlink={() => void clubLinks.unlink(playerId, `${name} is unlinked`)}
      onClaim={() =>
        void clubLinks.link(playerId, null, `You're ${name} in ${club.name}`)
      }
    />
  );
}
