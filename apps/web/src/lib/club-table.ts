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
  /** Those games' scores, in order, when known: who won each, for form. */
  games?: readonly { a: number; b: number }[];
  /** When it was played (ISO); "this week" counts from Monday. */
  endedAt: string;
};

export type TableRow = {
  playerId: string;
  name: string;
  /** Games played and won. */
  played: number;
  won: number;
  /** 0–100, rounded. */
  winPercent: number;
  /** 1 for the top; players level on wins and win rate share one, and the
   *  next is one lower (1, 1, 2). */
  rank: number;
  /** The last games, oldest first: true for a win. At most FORM_GAMES. */
  form: boolean[];
};

/** Games a player's form shows. */
export const FORM_GAMES = 5;

/** Who won each of a result's games, in order. Without the scores, the
 *  games won come first: the count is right, the order a guess. */
export const gameWinners = (result: ClubResult): SideId[] => {
  const { a, b } = result.gamesWon;
  const games = result.games;
  if (games && games.length === a + b) {
    return games.map((g) => (g.a > g.b ? 'A' : 'B'));
  }
  return [...Array<SideId>(a).fill('A'), ...Array<SideId>(b).fill('B')];
};

export const SIDE_OF: Record<ClubSlot, SideId> = {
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

export type TableOptions = {
  sport: SportId;
  /** Left out: both (a player's sheet showing all their games). */
  isDoubles?: boolean;
  since?: Date;
  /** Exclusive: a past period's end. */
  until?: Date;
};

/** In the table these options make: the sport, singles or doubles, and
 *  the period. */
export function isCounted(result: ClubResult, options: TableOptions): boolean {
  if (result.sport !== options.sport) return false;
  if (options.isDoubles !== undefined && result.isDoubles !== options.isDoubles)
    return false;
  const at = Date.parse(result.endedAt);
  if (options.since && at < options.since.getTime()) return false;
  if (options.until && at >= options.until.getTime()) return false;
  return true;
}

export function clubTable(
  results: readonly ClubResult[],
  players: readonly ClubPlayer[],
  options: TableOptions
): TableRow[] {
  const listed = new Map(
    players.filter((p) => !p.isRemoved).map((p) => [p.id, p.name])
  );
  const tally = new Map<
    string,
    { played: number; won: number; form: boolean[] }
  >();
  // Oldest first, so each player's form ends on their latest game.
  const inOrder = [...results].sort(
    (x, y) => Date.parse(x.endedAt) - Date.parse(y.endedAt)
  );
  for (const result of inOrder) {
    if (!isCounted(result, options)) continue;
    for (const [slot, playerId] of Object.entries(result.slots) as [
      ClubSlot,
      string | undefined,
    ][]) {
      if (!playerId || !listed.has(playerId)) continue;
      const { a, b } = result.gamesWon;
      if (a + b === 0) continue;
      const row = tally.get(playerId) ?? { played: 0, won: 0, form: [] };
      row.played += a + b;
      row.won += SIDE_OF[slot] === 'A' ? a : b;
      for (const winner of gameWinners(result)) {
        row.form.push(winner === SIDE_OF[slot]);
      }
      row.form = row.form.slice(-FORM_GAMES);
      tally.set(playerId, row);
    }
  }
  const sorted = [...tally]
    .map(([playerId, { played, won, form }]) => ({
      playerId,
      name: listed.get(playerId) ?? '',
      played,
      won,
      winPercent: Math.round((won / played) * 100),
      form,
    }))
    .sort(
      (a, b) =>
        b.won - a.won ||
        b.won / b.played - a.won / a.played ||
        a.name.localeCompare(b.name)
    );
  // Level players share a rank, and the next one is one lower: 1, 1, 2.
  // Partners are always level, so skipping (1, 1, 3) would leave no 2nd.
  let rank = 0;
  return sorted.map((row, index) => {
    const above = sorted[index - 1];
    const isLevel =
      !!above &&
      above.won === row.won &&
      above.won * row.played === row.won * above.played;
    if (!isLevel) rank += 1;
    return { ...row, rank };
  });
}

/**
 * How each player's rank moved: the table before the latest day's games
 * against `rows`, the table now (up is positive). On the period's first day
 * of games (always, for Today) there's no earlier day, so before its latest
 * game instead: the night's moves, game by game. `since` is null, with no
 * moves, when there's nothing earlier at all. A player new since has none.
 */
export function rankMoves(
  rows: readonly TableRow[],
  results: readonly ClubResult[],
  players: readonly ClubPlayer[],
  options: TableOptions
): { since: { day: Date } | 'last game' | null; moves: Map<string, number> } {
  const none = { since: null, moves: new Map<string, number>() };
  const times = results
    .filter((r) => isCounted(r, options))
    .map((r) => Date.parse(r.endedAt));
  if (!times.length) return none;
  const latest = new Date(Math.max(...times));
  const day = new Date(
    latest.getFullYear(),
    latest.getMonth(),
    latest.getDate()
  );
  let since: { day: Date } | 'last game' = { day };
  const until = (at: Date) =>
    options.until && options.until < at ? options.until : at;
  let before = clubTable(results, players, { ...options, until: until(day) });
  if (!before.length) {
    since = 'last game';
    before = clubTable(results, players, {
      ...options,
      until: until(latest),
    });
  }
  if (!before.length) return none;
  const rankBefore = new Map(before.map((r) => [r.playerId, r.rank]));
  const moves = new Map<string, number>();
  for (const row of rows) {
    const was = rankBefore.get(row.playerId);
    if (was !== undefined) moves.set(row.playerId, was - row.rank);
  }
  return { since, moves };
}

/** The podium's mark in a shared table. */
const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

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

const PERIOD_ORDER: Period[] = ['today', 'week', 'month', 'all'];

/** The shortest period from `from` on with something in it, for a page
 *  opened without a choice: today (or `from`), else this week, this month,
 *  all time. `from` when nothing was played at all. */
export function firstPeriodWith(
  playedAt: readonly string[],
  now: Date,
  from: Period = 'today'
): Period {
  const times = playedAt.map((at) => Date.parse(at));
  return (
    PERIOD_ORDER.slice(PERIOD_ORDER.indexOf(from)).find((period) => {
      const since = periodStart(period, now)?.getTime();
      return times.some((t) => since === undefined || t >= since);
    }) ?? from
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

/** The table as WhatsApp text: the club, what it covers, one line per
 *  player, the link. */
export function tableShareText(
  sport: SportId,
  clubName: string,
  heading: string,
  rows: readonly TableRow[],
  url: string
): string {
  const lines = rows.map(
    (row) =>
      `${MEDALS[row.rank] ?? `${row.rank}.`} ${row.name} — ${row.won}/${row.played} ${gameUnit(sport)}s won (${row.winPercent}%)`
  );
  const emoji = SPORT_EMOJI[sport] ?? '🏆';
  return [`${emoji} ${clubName}`, heading, '', ...lines, '', url].join('\n');
}
