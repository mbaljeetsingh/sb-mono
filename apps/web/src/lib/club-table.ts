import {
  defaultPresetBySport,
  getPreset,
  type SideId,
  unitNoun,
} from '@sb/engine';
import type { SportId } from '@sb/sync';
import type { ClubPlayer } from './club-players';

// A club's table: per player, the games played and won across the club's
// matches, however many each match had (one game, a best of 3, or one
// stopped at 1–1), or the matches. Ranked by wins, then win %, then name;
// each sport, and doubles and singles, are separate tables. Pure, so the
// ranking rule is tested here.

export type ClubSlot = 'a1' | 'a2' | 'b1' | 'b2';

/** A club match with at least one finished game, as the table reads it. */
export type ClubResult = {
  sport: SportId;
  isDoubles: boolean;
  /** The club player id in each slot (`matches.club_players`). */
  slots: Partial<Record<ClubSlot, string>>;
  /** Finished games each side won. */
  gamesWon: { a: number; b: number };
  /** Over or ended: it counts as a match. */
  isFinished: boolean;
  /** The match's winner; null when it stopped level or is still on. */
  winner: SideId | null;
  /** When it was played (ISO); "this week" counts from Monday. */
  endedAt: string;
  /** Played as a best of 3 or more (live): a match apart from its games. */
  isMultiGame?: boolean;
};

export type TableRow = {
  playerId: string;
  name: string;
  /** Games played and won. */
  played: number;
  won: number;
  /** 0–100, rounded. */
  winPercent: number;
};

const SIDE_OF: Record<ClubSlot, SideId> = {
  a1: 'A',
  a2: 'A',
  b1: 'B',
  b2: 'B',
};

/** Monday 00:00 of the week `now` is in, local time. */
export function weekStart(now: Date): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

/** No match lasts this long: one set up longer ago was left on court. */
const LEFT_ON_COURT_MS = 12 * 60 * 60 * 1000;

/**
 * A match set up over 12 hours ago and never ended: nobody ended it, so it
 * counts as stopped at its score (off "On court now", a match for the
 * table). Not midnight: a late night's last match is still on.
 */
export function isLeftOnCourt(startedAt: string, now: Date): boolean {
  return now.getTime() - Date.parse(startedAt) > LEFT_ON_COURT_MS;
}

/** What the table counts: every game played (the default), or matches. */
export type Count = 'games' | 'matches';

/** Who a match counts as won by: its winner, or for one stopped early, the
 *  side ahead on games; level is nobody's. */
const matchWinner = (result: ClubResult): SideId | null => {
  if (result.winner) return result.winner;
  const { a, b } = result.gamesWon;
  return a > b ? 'A' : b > a ? 'B' : null;
};

export function clubTable(
  results: readonly ClubResult[],
  players: readonly ClubPlayer[],
  options: {
    sport: SportId;
    isDoubles: boolean;
    since?: Date;
    /** Exclusive: a past period's end. */
    until?: Date;
    count?: Count;
  }
): TableRow[] {
  const byMatch = options.count === 'matches';
  const listed = new Map(
    players.filter((p) => !p.isRemoved).map((p) => [p.id, p.name])
  );
  const tally = new Map<string, { played: number; won: number }>();
  const since = options.since?.getTime();
  const until = options.until?.getTime();
  for (const result of results) {
    if (result.sport !== options.sport) continue;
    if (result.isDoubles !== options.isDoubles) continue;
    const at = Date.parse(result.endedAt);
    if (since !== undefined && at < since) continue;
    if (until !== undefined && at >= until) continue;
    for (const [slot, playerId] of Object.entries(result.slots) as [
      ClubSlot,
      string | undefined,
    ][]) {
      if (!playerId || !listed.has(playerId)) continue;
      const { a, b } = result.gamesWon;
      if (a + b === 0) continue;
      if (byMatch && !result.isFinished) continue;
      const row = tally.get(playerId) ?? { played: 0, won: 0 };
      if (byMatch) {
        row.played += 1;
        if (SIDE_OF[slot] === matchWinner(result)) row.won += 1;
      } else {
        row.played += a + b;
        row.won += SIDE_OF[slot] === 'A' ? a : b;
      }
      tally.set(playerId, row);
    }
  }
  return [...tally]
    .map(([playerId, { played, won }]) => ({
      playerId,
      name: listed.get(playerId) ?? '',
      played,
      won,
      winPercent: Math.round((won / played) * 100),
    }))
    .sort(
      (a, b) =>
        b.won - a.won ||
        b.won / b.played - a.won / a.played ||
        a.name.localeCompare(b.name)
    );
}

const SPORT_EMOJI: Partial<Record<SportId, string>> = {
  badminton: '🏸',
  'table-tennis': '🏓',
  tennis: '🎾',
  padel: '🎾',
};

/** "Mon 7 Dec", in the device's language unless `locale` is given. */
const dayAndDate = (date: Date, locale?: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);

/** The week `now` is in, Monday to Sunday: "Mon 7 Dec – Sun 13 Dec". */
function weekRange(now: Date, locale?: string): string {
  const start = weekStart(now);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${dayAndDate(start, locale)} – ${dayAndDate(end, locale)}`;
}

/** What a table covers: today, this week (from Monday), this month or
 *  every result. */
export type Period = 'today' | 'week' | 'month' | 'all';

export const PERIOD_NAMES: Record<Period, string> = {
  today: 'Today',
  week: 'This week',
  month: 'This month',
  all: 'All time',
};

/** Where the period starts, local time; undefined for all time. */
export function periodStart(period: Period, now: Date): Date | undefined {
  switch (period) {
    case 'today':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week':
      return weekStart(now);
    case 'month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'all':
      return undefined;
  }
}

/** Where the period ends (exclusive), local time; undefined for all time. */
export function periodEnd(period: Period, at: Date): Date | undefined {
  const start = periodStart(period, at);
  if (!start) return undefined;
  const end = new Date(start);
  if (period === 'today') end.setDate(end.getDate() + 1);
  if (period === 'week') end.setDate(end.getDate() + 7);
  if (period === 'month') end.setMonth(end.getMonth() + 1);
  return end;
}

/** A local day as `2026-12-11`, for links. */
export const localDay = (at: Date): string =>
  [at.getFullYear(), at.getMonth() + 1, at.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');

/** `2026-12-11` as midday that day, local time; null when it isn't one. */
export function parseLocalDay(day: string): Date | null {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return null;
  const at = new Date(y, m - 1, d, 12);
  return at.getMonth() === m - 1 ? at : null;
}

/** The shortest period with something in it, for a page opened without a
 *  choice: today, else this week, this month, all time. Today when nothing
 *  was played at all. */
export function firstPeriodWith(
  playedAt: readonly string[],
  now: Date
): Period {
  const times = playedAt.map((at) => Date.parse(at));
  const periods: Period[] = ['today', 'week', 'month', 'all'];
  return (
    periods.find((period) => {
      const since = periodStart(period, now)?.getTime();
      return times.some((t) => since === undefined || t >= since);
    }) ?? 'today'
  );
}

/** The period's dates: "Fri 11 Dec", "Mon 7 Dec – Sun 13 Dec" or
 *  "December 2026"; null for all time. */
export function periodDates(
  period: Period,
  now: Date,
  locale?: string
): string | null {
  switch (period) {
    case 'today':
      return dayAndDate(now, locale);
    case 'week':
      return weekRange(now, locale);
    case 'month':
      return new Intl.DateTimeFormat(locale, {
        month: 'long',
        year: 'numeric',
      }).format(now);
    case 'all':
      return null;
  }
}

/** What the table covers, with its dates, for sharing: "This week (Mon 7
 *  Dec – Sun 13 Dec)" or "All time, up to Fri 11 Dec". */
export function periodText(period: Period, now: Date, locale?: string): string {
  const dates = periodDates(period, now, locale);
  return dates
    ? `${PERIOD_NAMES[period]} (${dates})`
    : `All time, up to ${dayAndDate(now, locale)}`;
}

/** What a sport's "games" are: sets where games make up sets (tennis,
 *  padel), games elsewhere. */
export const gameUnit = (sport: SportId): 'game' | 'set' =>
  unitNoun(getPreset(defaultPresetBySport[sport]).config);

/** The word for what a table counts: "games" (or "sets"), or "matches". */
export const countNoun = (sport: SportId, count: Count): string =>
  count === 'matches' ? 'matches' : `${gameUnit(sport)}s`;

/** The table as WhatsApp text: the club, what it covers, one line per
 *  player, the link. */
export function tableShareText(
  sport: SportId,
  clubName: string,
  heading: string,
  rows: readonly TableRow[],
  url: string,
  count: Count = 'games'
): string {
  const lines = rows.map(
    (row, index) =>
      `${index + 1}. ${row.name} — ${row.won}/${row.played} ${countNoun(sport, count)} won (${row.winPercent}%)`
  );
  const emoji = SPORT_EMOJI[sport] ?? '🏆';
  return [`${emoji} ${clubName}`, heading, '', ...lines, '', url].join('\n');
}
