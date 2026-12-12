import { canTypeResult, getPreset, type MatchSummary } from '@sb/engine';
import { isPresetId, sportIdFromPreset } from '@sb/sync';
import { Link } from '@tanstack/react-router';
import { Radio } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ClubMatch } from '@/data/clubs';
import {
  groupByPairing,
  hasClubPlayers,
  type PairingGroup,
} from '@/lib/club-results';
import { firstPeriodWith, type Period, periodStart } from '@/lib/club-table';
import { PairingRow, type ResultEntry } from './pairing-row';
import { EMPTY, PeriodFilter } from './period-filter';
import { type GamesAction, playedAt, ResultRow, teamName } from './result-row';

const PAGE = 20;

/** Games on court now, a point at a time. */
export function LiveNow({
  clubId,
  matches,
  summaries,
}: {
  clubId: string;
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
              state={{ fromClub: clubId }}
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

/** "Today", "Yesterday" or "Mon 7 Dec": a day's heading in Results. */
export function dayLabel(iso: string, now: Date): string {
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

/** Finished games, newest first under a heading per day; the same pairing's
 *  games on a day share a row. The owner can open one to fix it, or delete
 *  it. */
export function ClubResults({
  clubId,
  matches,
  summaries,
  isOwner,
  now,
  period: picked,
  onPeriod,
  onGames,
}: {
  clubId: string;
  matches: readonly ClubMatch[];
  summaries: ReadonlyMap<string, MatchSummary>;
  isOwner: boolean;
  now: Date;
  /** The one picked; none: the shortest period with results, today first
   *  (the session in front of you, and its rematches). */
  period: Period | undefined;
  onPeriod: (period: Period) => void;
  /** The owner's games dialog for a result's pairing: to add games, or fix
   *  a typed score. */
  onGames?: (match: ClubMatch) => void;
}) {
  // One way in for both: games join a pairing on any day (saved on that
  // day), in a format typed in and with the club's players; a typed score
  // can be fixed.
  // Named for what the dialog offers: adding (and fixing), or only fixing.
  const gamesOf = (entry: ResultEntry): GamesAction | undefined => {
    if (!onGames) return undefined;
    const open = () => onGames(entry.match);
    if (canAddGames(entry.match)) return { open, label: 'Add / edit games' };
    return entry.summary?.isTyped ? { open, label: 'Edit score' } : undefined;
  };
  const [shown, setShown] = useState(PAGE);
  const period = picked ?? firstPeriodWith(matches.map(playedAt), now);
  const since = periodStart(period, now)?.getTime();
  const inPeriod = matches.filter(
    (match) => since === undefined || Date.parse(playedAt(match)) >= since
  );
  // A club playing more than one sport says which each result was.
  const hasSports =
    new Set(matches.map((m) => sportIdFromPreset(m.sport_preset))).size > 1;
  const groups = groupByPairing(resultEntries(inPeriod, summaries, now));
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
      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-muted">
          {EMPTY[period]}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {byDay(groups.slice(0, shown)).map(([day, dayGroups]) => (
            <div key={day} className="flex flex-col gap-1">
              <h3 className="px-1 text-xs font-semibold text-fg-muted">
                {day}
              </h3>
              <ul className="flex flex-col divide-y divide-border">
                {dayGroups.map((group) =>
                  group.items.length > 1 ? (
                    <PairingRow
                      key={group.key}
                      clubId={clubId}
                      group={group}
                      isOwner={isOwner}
                      gamesOf={gamesOf}
                      hasSport={hasSports}
                      now={now}
                    />
                  ) : (
                    <ResultRow
                      key={group.key}
                      clubId={clubId}
                      match={group.items[0]!.match}
                      summary={group.items[0]!.summary}
                      isOwner={isOwner}
                      games={gamesOf(group.items[0]!)}
                      hasSport={hasSports}
                      now={now}
                    />
                  )
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
      {groups.length > shown && (
        <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>
          Show more
        </Button>
      )}
    </section>
  );
}

/** Whether another game can be typed for a match's pairing. */
const canAddGames = (match: ClubMatch) =>
  isPresetId(match.sport_preset) &&
  canTypeResult(getPreset(match.sport_preset).config) &&
  hasClubPlayers({ isDoubles: match.is_doubles, slots: match.slots });

/** Results as Results groups them. */
export const resultEntries = (
  matches: readonly ClubMatch[],
  summaries: ReadonlyMap<string, MatchSummary>,
  now: Date
) =>
  matches.map((match): ResultEntry => {
    const summary = summaries.get(match.id);
    return {
      id: match.id,
      sport: sportIdFromPreset(match.sport_preset),
      isDoubles: match.is_doubles,
      slots: match.slots,
      gamesWon: summary?.gamesWon ?? { a: 0, b: 0 },
      games: summary?.games ?? [],
      day: dayLabel(playedAt(match), now),
      match,
      summary,
    };
  });

/** The pairing `matchId` is in, on its day, among `matches`. */
export const pairingOf = (
  matches: readonly ClubMatch[],
  summaries: ReadonlyMap<string, MatchSummary>,
  now: Date,
  matchId: string
) =>
  groupByPairing(resultEntries(matches, summaries, now)).find((group) =>
    group.items.some((item) => item.id === matchId)
  );

/** Rows in runs of one day each, newest first as given. */
function byDay(
  groups: readonly PairingGroup<ResultEntry>[]
): [string, PairingGroup<ResultEntry>[]][] {
  const days: [string, PairingGroup<ResultEntry>[]][] = [];
  for (const group of groups) {
    const last = days.at(-1);
    if (last?.[0] === group.day) last[1].push(group);
    else days.push([group.day, [group]]);
  }
  return days;
}
