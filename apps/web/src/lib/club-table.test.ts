import { describe, expect, it } from 'vite-plus/test';
import type { ClubPlayer } from './club-players';
import {
  firstPeriodWith,
  localDay,
  parseLocalDay,
  periodEnd,
  type ClubResult,
  clubTable,
  periodStart,
  periodText,
  tableShareText,
  weekStart,
  isLeftOnCourt,
  countNoun,
} from './club-table';

const players: ClubPlayer[] = [
  { id: 'raj', name: 'Raj' },
  { id: 'amit', name: 'Amit' },
  { id: 'sim', name: 'Simran' },
  { id: 'kar', name: 'Karan' },
  { id: 'old', name: 'Old', isRemoved: true },
];

const doubles = (
  a: [string, string],
  b: [string, string],
  winner: 'A' | 'B',
  endedAt = '2026-12-10T18:00:00Z'
): ClubResult => ({
  sport: 'badminton',
  isDoubles: true,
  slots: { a1: a[0], a2: a[1], b1: b[0], b2: b[1] },
  // One game: the winner's.
  gamesWon: winner === 'A' ? { a: 1, b: 0 } : { a: 0, b: 1 },
  isFinished: true,
  winner,
  endedAt,
});

describe('clubTable', () => {
  it('counts games, however many a match had', () => {
    const results: ClubResult[] = [
      // A best of 3 won 2–1, then a best of 3 stopped at 1–1.
      {
        ...doubles(['raj', 'amit'], ['sim', 'kar'], 'A'),
        gamesWon: { a: 2, b: 1 },
      },
      {
        ...doubles(['raj', 'sim'], ['amit', 'kar'], 'A'),
        gamesWon: { a: 1, b: 1 },
      },
      // Nothing finished yet: not in the table.
      {
        ...doubles(['raj', 'kar'], ['amit', 'sim'], 'A'),
        gamesWon: { a: 0, b: 0 },
      },
    ];
    const table = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
    });
    // Raj and Amit: 2 of 3, then 1 of 2. Simran and Karan: 1 of 3, 1 of 2.
    expect(table.map((r) => [r.name, r.won, r.played])).toEqual([
      ['Amit', 3, 5],
      ['Raj', 3, 5],
      ['Karan', 2, 5],
      ['Simran', 2, 5],
    ]);
  });

  it('takes a match set up over 12 hours ago as left on court', () => {
    const now = new Date(2026, 11, 11, 19, 0);
    expect(
      isLeftOnCourt(new Date(2026, 11, 10, 21, 30).toISOString(), now)
    ).toBe(true);
    expect(
      isLeftOnCourt(new Date(2026, 11, 11, 6, 30).toISOString(), now)
    ).toBe(true);
    expect(
      isLeftOnCourt(new Date(2026, 11, 11, 7, 30).toISOString(), now)
    ).toBe(false);
    // Past midnight, the evening's last match is still on.
    const lateNight = new Date(2026, 11, 12, 0, 10);
    expect(
      isLeftOnCourt(new Date(2026, 11, 11, 23, 50).toISOString(), lateNight)
    ).toBe(false);
  });

  it('counts matches when asked: a stopped one by games ahead, level for nobody', () => {
    const results: ClubResult[] = [
      // Won 2–1.
      {
        ...doubles(['raj', 'amit'], ['sim', 'kar'], 'A'),
        gamesWon: { a: 2, b: 1 },
      },
      // Stopped at 1–0: Raj and Simran ahead.
      {
        ...doubles(['raj', 'sim'], ['amit', 'kar'], 'A'),
        gamesWon: { a: 1, b: 0 },
        winner: null,
      },
      // Stopped level: played, won by nobody.
      {
        ...doubles(['raj', 'kar'], ['amit', 'sim'], 'A'),
        gamesWon: { a: 1, b: 1 },
        winner: null,
      },
      // Still on court: not a match yet.
      {
        ...doubles(['amit', 'kar'], ['raj', 'sim'], 'A'),
        gamesWon: { a: 1, b: 0 },
        isFinished: false,
        winner: null,
      },
    ];
    const table = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
      count: 'matches',
    });
    expect(table.map((r) => [r.name, r.won, r.played])).toEqual([
      ['Raj', 2, 3],
      ['Amit', 1, 3],
      ['Simran', 1, 3],
      ['Karan', 0, 3],
    ]);
  });

  it('ranks by wins, then win %, then name', () => {
    const results = [
      doubles(['raj', 'amit'], ['sim', 'kar'], 'A'),
      doubles(['raj', 'sim'], ['amit', 'kar'], 'A'),
      doubles(['raj', 'kar'], ['amit', 'sim'], 'B'),
    ];
    const table = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
    });
    expect(table.map((r) => [r.name, r.won, r.played, r.winPercent])).toEqual([
      ['Amit', 2, 3, 67],
      ['Raj', 2, 3, 67],
      ['Simran', 2, 3, 67],
      ['Karan', 0, 3, 0],
    ]);
  });

  it('puts the better win rate first at equal wins', () => {
    const results = [
      doubles(['raj', 'amit'], ['sim', 'kar'], 'A'),
      doubles(['raj', 'sim'], ['amit', 'kar'], 'B'),
    ];
    const table = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
    });
    // Amit 2/2, Raj 1/2, Karan 1/2, Simran 0/2.
    expect(table.map((r) => r.name)).toEqual([
      'Amit',
      'Karan',
      'Raj',
      'Simran',
    ]);
  });

  it('keeps each sport to its own table', () => {
    const results: ClubResult[] = [
      doubles(['raj', 'amit'], ['sim', 'kar'], 'A'),
      { ...doubles(['raj', 'amit'], ['sim', 'kar'], 'B'), sport: 'pickleball' },
    ];
    const badminton = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
    });
    expect(badminton.find((r) => r.name === 'Raj')).toMatchObject({
      played: 1,
      won: 1,
    });
    const pickleball = clubTable(results, players, {
      sport: 'pickleball',
      isDoubles: true,
    });
    expect(pickleball.find((r) => r.name === 'Raj')).toMatchObject({
      played: 1,
      won: 0,
    });
  });

  it('keeps singles, older weeks and removed players out', () => {
    const results: ClubResult[] = [
      doubles(['raj', 'old'], ['sim', 'kar'], 'A', '2026-12-01T18:00:00Z'),
      doubles(['raj', 'amit'], ['sim', 'kar'], 'B'),
      {
        sport: 'badminton',
        isDoubles: false,
        slots: { a1: 'raj', b1: 'amit' },
        gamesWon: { a: 1, b: 0 },
        isFinished: true,
        winner: 'A',
        endedAt: '2026-12-10T18:00:00Z',
      },
    ];
    const week = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
      since: new Date('2026-12-07T00:00:00Z'),
    });
    expect(week.find((r) => r.name === 'Raj')).toMatchObject({
      played: 1,
      won: 0,
    });
    const all = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: true,
    });
    expect(all.find((r) => r.name === 'Raj')).toMatchObject({
      played: 2,
      won: 1,
    });
    expect(all.some((r) => r.playerId === 'old')).toBe(false);
    const singles = clubTable(results, players, {
      sport: 'badminton',
      isDoubles: false,
    });
    expect(singles.map((r) => r.name)).toEqual(['Raj', 'Amit']);
  });
});

describe('weekStart', () => {
  it('is the Monday before, at midnight', () => {
    const start = weekStart(new Date(2026, 11, 13, 21, 30)); // Sunday
    expect([start.getDate(), start.getDay(), start.getHours()]).toEqual([
      7, 1, 0,
    ]);
    expect(weekStart(new Date(2026, 11, 7, 9)).getDate()).toBe(7); // Monday
  });
});

describe('periodText', () => {
  const friday = new Date(2026, 11, 11, 20, 45);
  it('gives the week its days and dates, Monday to Sunday', () => {
    expect(periodText('week', friday, 'en-GB')).toBe(
      'This week (Mon 7 Dec – Sun 13 Dec)'
    );
  });

  it('crosses a month', () => {
    expect(periodText('week', new Date(2026, 11, 2), 'en-GB')).toBe(
      'This week (Mon 30 Nov – Sun 6 Dec)'
    );
  });

  it('dates today and the month', () => {
    expect(periodText('today', friday, 'en-GB')).toBe('Today (Fri 11 Dec)');
    expect(periodText('month', friday, 'en-GB')).toBe(
      'This month (December 2026)'
    );
  });

  it('dates all time to today', () => {
    expect(periodText('all', friday, 'en-GB')).toBe(
      'All time, up to Fri 11 Dec'
    );
  });
});

describe('periodStart', () => {
  const friday = new Date(2026, 11, 11, 20, 45);
  it('starts today at midnight, the week on Monday, the month on the 1st', () => {
    const day = (d: Date | undefined) => d && [d.getDate(), d.getHours()];
    expect(day(periodStart('today', friday))).toEqual([11, 0]);
    expect(day(periodStart('week', friday))).toEqual([7, 0]);
    expect(day(periodStart('month', friday))).toEqual([1, 0]);
    expect(periodStart('all', friday)).toBeUndefined();
  });
});

describe('tableShareText', () => {
  it('lists the table and the link', () => {
    const text = tableShareText(
      'badminton',
      'Riverside Sports Club',
      'This week',
      [{ playerId: 'raj', name: 'Raj', played: 6, won: 5, winPercent: 83 }],
      'https://usescoreboard.app/c/1'
    );
    expect(text).toBe(
      '🏸 Riverside Sports Club\nThis week\n\n1. Raj — 5/6 games won (83%)\n\nhttps://usescoreboard.app/c/1'
    );
  });

  it("uses the sport's emoji, or a cup", () => {
    const title = (sport: 'tennis' | 'squash') =>
      tableShareText(sport, 'Club', 'All time', [], 'u').split('\n')[0];
    expect(title('tennis')).toBe('🎾 Club');
    expect(title('squash')).toBe('🏆 Club');
  });
});

describe('countNoun', () => {
  it('says sets where games make up sets', () => {
    expect(countNoun('badminton', 'games')).toBe('games');
    expect(countNoun('tennis', 'games')).toBe('sets');
    expect(countNoun('padel', 'games')).toBe('sets');
    expect(countNoun('tennis', 'matches')).toBe('matches');
  });
});

describe('firstPeriodWith', () => {
  // Friday 11 December 2026, 20:00 local.
  const now = new Date(2026, 11, 11, 20, 0);
  const at = (d: Date) => d.toISOString();

  it('is today when something was played today', () => {
    expect(firstPeriodWith([at(new Date(2026, 11, 11, 9))], now)).toBe('today');
  });

  it('falls back to this week, this month, then all time', () => {
    expect(firstPeriodWith([at(new Date(2026, 11, 7, 19))], now)).toBe('week');
    expect(firstPeriodWith([at(new Date(2026, 11, 2, 19))], now)).toBe('month');
    expect(firstPeriodWith([at(new Date(2026, 10, 28, 19))], now)).toBe('all');
  });

  it('stays on today for a club with no results', () => {
    expect(firstPeriodWith([], now)).toBe('today');
  });
});

describe('a shared day', () => {
  it('round-trips a local day', () => {
    const day = parseLocalDay('2026-12-11');
    expect(day && localDay(day)).toBe('2026-12-11');
    expect(parseLocalDay('2026-02-31')).toBeNull();
  });

  it('ends a period where the next begins', () => {
    const at = new Date(2026, 11, 11, 12);
    expect(periodEnd('today', at)).toEqual(new Date(2026, 11, 12));
    expect(periodEnd('week', at)).toEqual(new Date(2026, 11, 14));
    expect(periodEnd('month', at)).toEqual(new Date(2027, 0, 1));
    expect(periodEnd('all', at)).toBeUndefined();
  });
});
