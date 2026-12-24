import { describe, expect, it } from 'vite-plus/test';
import { getPreset } from '../registry';
import type { RacquetEvent, SideId } from '../sports/racquet-shared';
import { matchStats } from './match-stats';

let seq = 0;
const ev = (type: string, extra: Record<string, unknown> = {}): RacquetEvent =>
  ({
    id: `E${String(seq++).padStart(4, '0')}`,
    ts: seq,
    type,
    ...extra,
  }) as RacquetEvent;

const start = (serverSide: SideId = 'A', isDoubles = false) =>
  ev('match.start', { serverSide, serverCourt: 'right', isDoubles });
const pts = (side: SideId, n: number) =>
  Array.from({ length: n }, () => ev('point', { side }));
/** Points in order from a string: "AAB" is A, A, then B. */
const run = (rallies: string) =>
  rallies.split('').map((side) => ev('point', { side }));

const config = (id: string, gamesToWin = 2) => ({
  ...getPreset(id).config,
  gamesToWin,
});

describe('matchStats', () => {
  it('has none without rallies (a typed result, a match not started)', () => {
    expect(matchStats([], config('badminton-21'))).toBeNull();
    expect(matchStats([start()], config('badminton-21'))).toBeNull();
  });

  it('counts points, the longest run and the biggest lead in a game', () => {
    const cfg = config('badminton-21', 1);
    const stats = matchStats(
      [start(), ...run('AAB'), ...pts('A', 4), ...pts('B', 2)],
      cfg
    )!;
    const { a, b } = stats.match;
    expect([a.points, b.points]).toEqual([6, 3]);
    expect(a.streak).toEqual({
      length: 4,
      unit: 0,
      from: { a: 2, b: 1 },
      to: { a: 6, b: 1 },
    });
    expect(b.streak?.length).toBe(2);
    expect(a.lead).toEqual({ lead: 5, unit: 0, score: { a: 6, b: 1 } });
    expect(b.lead).toBeNull();
  });

  it('finds the comeback in a game won from behind', () => {
    const cfg = config('badminton-21', 1);
    // B leads 16–11, then A takes ten in a row: 21–16.
    const stats = matchStats(
      [start(), ...pts('A', 11), ...pts('B', 16), ...pts('A', 10)],
      cfg
    )!;
    expect(stats.match.a.comeback).toEqual({
      deficit: 5,
      unit: 0,
      at: { a: 11, b: 16 },
      final: { a: 21, b: 16 },
    });
    // Behind at the start doesn't count for a game lost.
    expect(stats.match.b.comeback).toBeNull();
  });

  it('counts game points taken, and serve won', () => {
    const cfg = config('badminton-21', 1);
    // 20–19 to A: game point; B saves it (20–20), A wins 22–20.
    const stats = matchStats(
      [start(), ...pts('A', 19), ...pts('B', 19), ...run('ABAA')],
      cfg
    )!;
    expect(stats.match.a.gamePoints).toEqual({ chances: 2, won: 1 });
    // 19–20 is no game point for B, and 20–20 none for either.
    expect(stats.match.b.gamePoints).toEqual({ chances: 0, won: 0 });
    // Rally scoring: the winner of a rally serves the next.
    const { a, b } = stats.match;
    expect(a.served + b.served).toBe(stats.match.rallies);
    expect(a.wonOnServe + b.wonOnServe).toBeLessThanOrEqual(
      a.served + b.served
    );
  });

  it('keeps each game apart, and the match takes the best of them', () => {
    const cfg = config('badminton-21', 2);
    const stats = matchStats(
      [
        start(),
        ...pts('A', 21),
        ...pts('B', 3),
        ...pts('A', 5),
        ...pts('B', 15),
        ...pts('A', 16),
      ],
      cfg
    )!;
    expect(stats.units).toHaveLength(2);
    expect(stats.units[0]!.a.points).toBe(21);
    expect(stats.units[1]!.a.points).toBe(21);
    // The 21 in a row in game 1 is the match's run; it doesn't carry over.
    expect(stats.match.a.streak).toMatchObject({ length: 21, unit: 0 });
    expect(stats.units[1]!.a.streak?.length).toBe(16);
    expect(stats.match.a.points).toBe(42);
    expect(stats.match.b.points).toBe(18);
  });

  it('doubles: counts who served and who it was served to', () => {
    const cfg = { ...config('badminton-21', 1), doubles: true };
    // By BWF Law 11: a1→b1 (A wins), a1→b2 (B), b2→a1 (B), b2→a2 (A),
    // a2→b2 (A), a2→b1 (B).
    const stats = matchStats([start('A', true), ...run('ABBAAB')], cfg)!;
    expect(stats.match.players).toEqual({
      a1: { served: 2, wonServing: 1, received: 1, wonReceiving: 0 },
      a2: { served: 2, wonServing: 1, received: 1, wonReceiving: 1 },
      b1: { served: 0, wonServing: 0, received: 2, wonReceiving: 1 },
      b2: { served: 2, wonServing: 1, received: 2, wonReceiving: 1 },
    });
  });

  it('doubles: adds up each player’s rallies over the games', () => {
    const cfg = { ...config('badminton-21', 2), doubles: true };
    const stats = matchStats(
      [start('A', true), ...pts('A', 21), ...run('BABA'), ...pts('A', 19)],
      cfg
    )!;
    expect(stats.units).toHaveLength(2);
    for (const player of ['a1', 'a2', 'b1', 'b2'] as const) {
      const [first, second] = stats.units.map((unit) => unit!.players[player]);
      expect(stats.match.players[player]).toEqual({
        served: first!.served + second!.served,
        wonServing: first!.wonServing + second!.wonServing,
        received: first!.received + second!.received,
        wonReceiving: first!.wonReceiving + second!.wonReceiving,
      });
    }
  });

  it('has players’ numbers in doubles only', () => {
    const cfg = config('badminton-21', 1);
    expect(matchStats([start('A', true), ...run('AB')], cfg)!.hasPlayers).toBe(
      true
    );
    expect(matchStats([start('A'), ...run('AB')], cfg)!.hasPlayers).toBe(false);
  });

  it('has none in an older match of several games: its log misses a swap', () => {
    const first = [start('A', true), ...pts('A', 21)];
    const second = [...first, ev('game.end'), ...run('AB')];
    expect(matchStats(second, config('badminton-21', 2))!.hasPlayers).toBe(
      false
    );
    // The start of a second game can be undone, not the trade made there.
    expect(matchStats(first, config('badminton-21', 2))!.hasPlayers).toBe(
      false
    );
    // Cut to one game since.
    expect(matchStats(second, config('badminton-21', 1))!.hasPlayers).toBe(
      false
    );
    // Here who serves first in a game is in the log.
    expect(matchStats(second, config('table-tennis-21', 2))!.hasPlayers).toBe(
      true
    );
  });

  it('has them while every game was opened by a scorer that logs a swap', () => {
    const logged = { logsPartnerSwaps: true };
    const hasPlayers = (...later: Record<string, unknown>[]) =>
      matchStats(
        [
          ev('match.start', { serverSide: 'A', isDoubles: true, ...logged }),
          ...pts('A', 21),
          ...later.flatMap((mark) => [ev('game.end', mark), ...run('AB')]),
        ],
        config('badminton-21', 2)
      )!.hasPlayers;
    expect(hasPlayers()).toBe(true);
    expect(hasPlayers(logged, logged)).toBe(true);
    // An older device took over the scoring.
    expect(hasPlayers({})).toBe(false);
    expect(hasPlayers(logged, {})).toBe(false);
  });

  it('follows partners who trade places between games', () => {
    const stats = matchStats(
      [
        ev('match.start', {
          serverSide: 'A',
          isDoubles: true,
          logsPartnerSwaps: true,
        }),
        ...pts('A', 21),
        ev('game.end', { logsPartnerSwaps: true }),
        ev('partners.swap', { side: 'A' }),
        ...run('AB'),
      ],
      config('badminton-21', 2)
    )!;
    expect(stats.hasPlayers).toBe(true);
    // a1 served all of game 1. In game 2, a2→b1 (A wins), a2→b2 (B).
    const none = { served: 0, wonServing: 0, received: 0, wonReceiving: 0 };
    expect(stats.units[0]!.players.a1).toMatchObject({ served: 21 });
    expect(stats.units[1]!.players).toEqual({
      a1: none,
      a2: { ...none, served: 2, wonServing: 1 },
      b1: { ...none, received: 1 },
      b2: { ...none, received: 1, wonReceiving: 1 },
    });
  });

  it('has none where the log can’t say who stood where', () => {
    const log = [start('A', true), ...run('AABA')];
    for (const id of ['tennis-official', 'tennis-basic', 'padel-official']) {
      expect(matchStats(log, config(id, 1))!.hasPlayers).toBe(false);
    }
    const byHand = ev('score.correct', {
      games: [{ a: 2, b: 2 }],
      gamesWon: { a: 0, b: 0 },
    });
    expect(
      matchStats([...log, byHand, ...run('A')], config('badminton-21', 1))!
        .hasPlayers
    ).toBe(false);
  });

  it('counts a red card as a point to the other side, not a served rally', () => {
    const cfg = config('badminton-21', 1);
    const stats = matchStats(
      [start(), ...pts('A', 2), ev('penalty', { side: 'A', card: 'red' })],
      cfg
    )!;
    expect(stats.match.b.points).toBe(1);
    expect(stats.match.a.served + stats.match.b.served).toBe(2);
  });

  it('breaks a run at a score set by hand, and says the score was corrected', () => {
    const cfg = config('badminton-21', 1);
    const stats = matchStats(
      [
        start(),
        ...pts('A', 3),
        ev('score.correct', {
          games: [{ a: 10, b: 10 }],
          gamesWon: { a: 0, b: 0 },
        }),
        ...pts('A', 2),
      ],
      cfg
    )!;
    expect(stats.isCorrected).toBe(true);
    expect(stats.match.a.points).toBe(5);
    expect(stats.match.a.streak).toMatchObject({
      length: 3,
      from: { a: 0, b: 0 },
      to: { a: 3, b: 0 },
    });
    expect(matchStats([start(), ...pts('A', 2)], cfg)!.isCorrected).toBe(false);
  });

  it('drops a comeback in a game the score was corrected in', () => {
    const cfg = config('badminton-21', 2);
    const stats = matchStats(
      [
        start(),
        ...pts('B', 5),
        ...pts('A', 21),
        ev('score.correct', {
          games: [{ a: 0, b: 0 }],
          gamesWon: { a: 0, b: 0 },
        }),
        ...pts('B', 21),
      ],
      cfg
    )!;
    expect(stats.match.a.comeback).toBeNull();
    expect(stats.match.b.comeback).toBeNull();
  });

  it('ignores points after the match is over', () => {
    const cfg = config('badminton-21', 1);
    const stats = matchStats([start(), ...pts('A', 21), ...pts('B', 3)], cfg)!;
    expect(stats.match.b.points).toBe(0);
    expect(stats.match.rallies).toBe(21);
  });

  it('side-out: a rally won by the receivers scores nothing', () => {
    const cfg = config('pickleball-official', 1);
    // A serves and scores two, B wins the serve back (no point), B scores.
    const stats = matchStats([start(), ...run('AABB')], cfg)!;
    expect(stats.match.a.points).toBe(2);
    expect(stats.match.b.points).toBe(1);
    expect(stats.match.rallies).toBe(4);
  });

  it('tennis: every rally is a point, leads are in games within the set', () => {
    const cfg = config('tennis-official', 2);
    // A wins four games to love: 16 points in a row.
    const stats = matchStats([start(), ...pts('A', 16)], cfg)!;
    expect(stats.match.a.points).toBe(16);
    expect(stats.match.a.streak?.length).toBe(16);
    expect(stats.match.a.lead).toEqual({
      lead: 4,
      unit: 0,
      score: { a: 4, b: 0 },
    });
  });
});
