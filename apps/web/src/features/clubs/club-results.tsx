import type { MatchSummary } from '@sb/engine';
import { formatRelativeTime, sportIdFromPreset, sportLabel } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Radio, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ClubMatch } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { DeleteMatchDialog } from '@/features/match/delete-match-dialog';
import { type Period, periodStart } from '@/lib/club-table';
import { cn } from '@/lib/utils';
import { EMPTY, PeriodFilter } from './period-filter';

const PAGE = 20;

const teamName = (match: ClubMatch, side: 'A' | 'B') =>
  (side === 'A' ? match.team_name_a : match.team_name_b)?.trim() ||
  `Team ${side}`;

/** Games on court now, a point at a time. */
export function LiveNow({
  matches,
  summaries,
}: {
  matches: readonly ClubMatch[];
  summaries: ReadonlyMap<string, MatchSummary>;
}) {
  return (
    <section aria-labelledby="live-now" className="flex flex-col gap-3">
      <h2
        id="live-now"
        className="flex items-center gap-2 px-1 text-lg font-semibold"
      >
        <Radio className="size-4 text-destructive" />
        On court now
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {matches.map((match) => (
          <li key={match.id}>
            <Link
              to="/m/$id"
              params={{ id: match.id }}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition hover:border-border-strong"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {teamName(match, 'A')}
                <span className="text-fg-subtle"> v </span>
                {teamName(match, 'B')}
              </span>
              <span className="shrink-0 font-mono text-sm font-semibold">
                {summaries.get(match.id)?.scoreline}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const playedAt = (match: ClubMatch) => match.ended_at ?? match.updated_at;

/** "Today", "Yesterday" or "Mon 7 Dec": a day's heading in Results. */
function dayLabel(iso: string, now: Date): string {
  const day = new Date(iso);
  const start = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((start(now) - start(day)) / 86_400_000);
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(day);
}

/** Finished games, newest first under a heading per day; the owner can open
 *  one to fix it, or delete it. */
export function ClubResults({
  clubId,
  matches,
  summaries,
  isOwner,
  now,
  period,
  onPeriod,
}: {
  clubId: string;
  matches: readonly ClubMatch[];
  summaries: ReadonlyMap<string, MatchSummary>;
  isOwner: boolean;
  now: Date;
  /** Today by default: the session in front of you, and its rematches. */
  period: Period;
  onPeriod: (period: Period) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  const since = periodStart(period, now)?.getTime();
  const inPeriod = matches.filter(
    (match) => since === undefined || Date.parse(playedAt(match)) >= since
  );
  // A club playing more than one sport says which each result was.
  const hasSports =
    new Set(matches.map((m) => sportIdFromPreset(m.sport_preset))).size > 1;
  return (
    <section
      aria-labelledby="club-results"
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="club-results" className="text-lg font-semibold">
          Results
        </h2>
        <PeriodFilter period={period} onPeriod={onPeriod} />
      </div>
      {inPeriod.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-muted">
          {EMPTY[period]}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {byDay(inPeriod.slice(0, shown), now).map(([day, dayMatches]) => (
            <div key={day} className="flex flex-col gap-1">
              <h3 className="px-1 text-xs font-semibold text-fg-muted">
                {day}
              </h3>
              <ul className="flex flex-col divide-y divide-border">
                {dayMatches.map((match) => (
                  <ResultRow
                    key={match.id}
                    clubId={clubId}
                    match={match}
                    summary={summaries.get(match.id)}
                    isOwner={isOwner}
                    hasSport={hasSports}
                    now={now}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {inPeriod.length > shown && (
        <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>
          Show more
        </Button>
      )}
    </section>
  );
}

/** Results in runs of one day each, newest first as given. */
function byDay(
  matches: readonly ClubMatch[],
  now: Date
): [string, ClubMatch[]][] {
  const days: [string, ClubMatch[]][] = [];
  for (const match of matches) {
    const label = dayLabel(playedAt(match), now);
    const last = days.at(-1);
    if (last?.[0] === label) last[1].push(match);
    else days.push([label, [match]]);
  }
  return days;
}

function ResultRow({
  clubId,
  match,
  summary,
  isOwner,
  hasSport,
  now,
}: {
  clubId: string;
  match: ClubMatch;
  summary: MatchSummary | undefined;
  isOwner: boolean;
  /** Name the sport on the row. */
  hasSport: boolean;
  now: Date;
}) {
  const queryClient = useQueryClient();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const winner = summary?.status === 'final' ? summary.winner : null;
  const side = (s: 'A' | 'B') => (
    <span
      className={cn(
        winner && (winner === s ? 'font-semibold' : 'text-fg-muted')
      )}
    >
      {winner === s && (
        <Trophy className="mr-1 inline size-3.5 -translate-y-px text-success" />
      )}
      {teamName(match, s)}
    </span>
  );
  return (
    <li className="flex items-center gap-2 py-1">
      <Link
        to="/m/$id"
        params={{ id: match.id }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm">
            {side('A')}
            <span className="text-fg-subtle"> v </span>
            {side('B')}
          </span>
          <span className="block text-xs text-fg-muted">
            {hasSport &&
              `${sportLabel(sportIdFromPreset(match.sport_preset))} · `}
            {formatRelativeTime(playedAt(match), now)}
          </span>
        </span>
        <span className="shrink-0 font-mono text-sm font-semibold">
          {summary?.scoreline}
        </span>
      </Link>
      {isOwner && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Delete result"
            className="text-fg-muted"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
          </Button>
          <DeleteMatchDialog
            matchId={match.id}
            matchLabel={`${teamName(match, 'A')} vs ${teamName(match, 'B')}`}
            open={isDeleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={() =>
              void queryClient.invalidateQueries({
                queryKey: queryKeys.clubs.matches(clubId),
              })
            }
          />
        </>
      )}
    </li>
  );
}
