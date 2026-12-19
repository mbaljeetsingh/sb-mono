import { describe, expect, it } from 'vite-plus/test';
import type { ClubPlayer } from './club-players';
import { ordinal, playerStats } from './club-player-stats';
import { type ClubResult, clubTable } from './club-table';

const players: ClubPlayer[] = [
  { id: 'raj', name: 'Raj' },
  { id: 'amit', name: 'Amit' },
  { id: 'sim', name: 'Simran' },
  { id: 'kar', name: 'Karan' },
  { id: 'dev', name: 'Dev' },
  { id: 'old', name: 'Old', isRemoved: true },
];

const DOUBLES = { sport: 'badminton', isDoubles: true } as const;
const SINGLES = { sport: 'badminton', isDoubles: false } as const;

/** A doubles match of these games, side A's score first. */
const doubles = (
  a: [string, string],
  b: [string, string],
  games: [number, number][],
  endedAt = '2026-12-10T18:00:00Z'
): ClubResult => ({
  ...DOUBLES,
  slots: { a1: a[0], a2: a[1], b1: b[0], b2: b[1] },
  gamesWon: {
    a: games.filter(([x, y]) => x > y).length,
    b: games.filter(([x, y]) => y > x).length,
  },
  games: games.map(([x, y]) => ({ a: x, b: y })),
  endedAt,
});

const singles = (
  a: string,
  b: string,
  games: [number, number][],
  endedAt = '2026-12-10T18:00:00Z'
): ClubResult => ({
  ...doubles([a, ''], [b, ''], games, endedAt),
  ...SINGLES,
  slots: { a1: a, b1: b },
});

/** Raj's games: five days of play with three partners. */
const rajGames: ClubResult[] = [
  doubles(
    ['raj', 'amit'],
    ['sim', 'kar'],
    [
      [21, 10],
      [21, 19],
    ],
    '2026-12-07T18:00:00Z'
  ),
  doubles(['sim', 'kar'], ['raj', 'amit'], [[19, 21]], '2026-12-07T19:00:00Z'),
  doubles(
    ['raj', 'sim'],
    ['amit', 'kar'],
    [
      [15, 21],
      [20, 22],
    ],
    '2026-12-08T18:00:00Z'
  ),
  doubles(['raj', 'amit'], ['dev', 'kar'], [[21, 5]], '2026-12-09T18:00:00Z'),
  doubles(['raj', 'kar'], ['sim', 'amit'], [[30, 29]], '2026-12-10T18:00:00Z'),
  doubles(
    ['raj', 'kar'],
    ['sim', 'amit'],
    [
      [18, 21],
      [14, 21],
    ],
    '2026-12-11T18:00:00Z'
  ),
];

const all = { ...DOUBLES };

describe('playerStats', () => {
  it('counts the games the table counts', () => {
    const stats = playerStats(rajGames, players, 'raj', all);
    const row = clubTable(rajGames, players, all).find(
      (r) => r.playerId === 'raj'
    );
    expect(stats.played).toBe(row?.played);
    expect(stats.won).toBe(row?.won);
    expect(stats.played).toBe(9);
    expect(stats.won).toBe(5);
    expect(stats.days).toBe(5);
  });

  it('keeps the last ten games as form and ends on the current run', () => {
    const stats = playerStats(rajGames, players, 'raj', all);
    expect(stats.form).toEqual([
      true,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    const long = Array.from({ length: 12 }, (_, i) =>
      doubles(
        ['raj', 'amit'],
        ['sim', 'kar'],
        [[21, i]],
        `2026-12-${String(i + 1).padStart(2, '0')}T18:00:00Z`
      )
    );
    const stats12 = playerStats(long, players, 'raj', all);
    expect(stats12.form).toHaveLength(10);
    expect(stats12.played).toBe(12);
  });

  it('finds close games and the biggest win from the scores', () => {
    const stats = playerStats(rajGames, players, 'raj', all);
    // 21–19, 21–19 (from side B), 20–22 and 30–29.
    expect(stats.close).toEqual({ played: 4, won: 3 });
    expect(stats.biggestWin).toEqual({
      mine: 21,
      theirs: 5,
      partner: 'Amit',
      opponents: 'Dev & Karan',
      endedAt: '2026-12-09T18:00:00Z',
    });
  });

  it('has no close games or biggest win without scores', () => {
    const { games: _scores, ...unscored } = rajGames[0]!;
    const stats = playerStats([unscored], players, 'raj', all);
    expect(stats.played).toBe(2);
    expect(stats.close).toBeNull();
    expect(stats.biggestWin).toBeNull();
  });

  it('records each partner and calls the best one', () => {
    const stats = playerStats(rajGames, players, 'raj', all);
    expect(stats.partners.map((p) => [p.name, p.won, p.played])).toEqual([
      ['Amit', 4, 4],
      ['Karan', 1, 3],
      ['Simran', 0, 2],
    ]);
    expect(stats.best?.name).toBe('Amit');
  });

  it('calls no best partner from one game, or from a losing record', () => {
    const one = rajGames.slice(0, 1);
    expect(playerStats(one, players, 'raj', all).best).toBeNull();
    // Karan is the only partner with three games: nothing to choose between.
    const losing = rajGames.slice(2);
    expect(playerStats(losing, players, 'raj', all).best).toBeNull();
  });

  it('records each pair against them and calls the hardest', () => {
    const extra = [
      doubles(
        ['raj', 'dev'],
        ['sim', 'amit'],
        [[10, 21]],
        '2026-12-12T18:00:00Z'
      ),
      doubles(
        ['raj', 'dev'],
        ['sim', 'kar'],
        [
          [21, 18],
          [21, 17],
        ],
        '2026-12-12T19:00:00Z'
      ),
    ];
    const stats = playerStats([...rajGames, ...extra], players, 'raj', all);
    const pair = (name: string) => stats.opponents.find((o) => o.name === name);
    expect(pair('Simran & Amit')).toMatchObject({ played: 4, won: 1 });
    expect(pair('Simran & Karan')).toMatchObject({ played: 5, won: 5 });
    expect(stats.hardest?.name).toBe('Simran & Amit');
  });

  it('counts the same pair whichever box each stood in', () => {
    const swapped = [
      doubles(['raj', 'amit'], ['sim', 'kar'], [[21, 10]]),
      doubles(['raj', 'amit'], ['kar', 'sim'], [[21, 10]]),
    ];
    const stats = playerStats(swapped, players, 'raj', all);
    expect(stats.opponents).toHaveLength(1);
    expect(stats.opponents[0]?.played).toBe(2);
  });

  it('leaves out names typed in for one game, but keeps removed players', () => {
    const results = [
      {
        ...doubles(['raj', 'amit'], ['sim', 'kar'], [[21, 10]]),
        slots: { a1: 'raj', b1: 'sim', b2: 'kar' },
      },
      doubles(['raj', 'old'], ['sim', 'kar'], [[21, 10]]),
    ];
    const stats = playerStats(results, players, 'raj', all);
    expect(stats.played).toBe(2);
    expect(stats.partners.map((p) => p.name)).toEqual(['Old']);
  });

  it('in singles, has opponents and no partners', () => {
    const results = [
      singles('raj', 'sim', [[21, 15]]),
      singles('sim', 'raj', [
        [21, 12],
        [21, 9],
      ]),
      singles('raj', 'sim', [[14, 21]], '2026-12-11T18:00:00Z'),
      singles('raj', 'kar', [
        [21, 3],
        [21, 4],
        [21, 5],
      ]),
    ];
    const stats = playerStats(results, players, 'raj', SINGLES);
    expect(stats.partners).toEqual([]);
    expect(stats.opponents.map((o) => [o.name, o.won, o.played])).toEqual([
      ['Simran', 1, 4],
      ['Karan', 3, 3],
    ]);
    expect(stats.hardest?.name).toBe('Simran');
  });

  it('counts only the table’s sport, kind and period', () => {
    const since = new Date('2026-12-09T00:00:00Z');
    const other = [
      { ...rajGames[0]!, sport: 'table-tennis' as const },
      singles('raj', 'sim', [[21, 15]]),
    ];
    const stats = playerStats([...rajGames, ...other], players, 'raj', {
      ...all,
      since,
    });
    expect(stats.played).toBe(4);
    expect(stats.days).toBe(3);
  });

  it('counts doubles and singles together when the kind is left out', () => {
    const results = [...rajGames, singles('raj', 'sim', [[21, 15]])];
    const { isDoubles: _kind, ...both } = all;
    const stats = playerStats(results, players, 'raj', both);
    const doublesOnly = playerStats(results, players, 'raj', all);
    expect(stats.played).toBe(doublesOnly.played + 1);
    expect(stats.opponents.some((o) => o.ids.length === 1)).toBe(true);
  });

  it('sees a set decided by two as close', () => {
    const sets: ClubResult = {
      ...singles('raj', 'sim', [
        [6, 4],
        [7, 6],
        [2, 6],
      ]),
      sport: 'tennis',
    };
    const stats = playerStats([sets], players, 'raj', {
      sport: 'tennis',
      isDoubles: false,
    });
    expect(stats.close).toEqual({ played: 2, won: 2 });
  });
});

describe('ordinal', () => {
  it('names a rank', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(
      [
        '1st',
        '2nd',
        '3rd',
        '4th',
        '11th',
        '12th',
        '13th',
        '21st',
        '22nd',
        '23rd',
        '101st',
        '111th',
      ]
    );
  });
});
