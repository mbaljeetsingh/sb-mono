import { describe, expect, it } from 'vite-plus/test';
import type { RacquetEvent } from '../sports/racquet-shared';
import {
  type SummaryInput,
  matchStatusFrom,
  summarizeMatch,
} from './match-summary';

let seq = 0;
const ev = (type: string, extra: Record<string, unknown> = {}): RacquetEvent =>
  ({
    id: `E${String(seq++).padStart(4, '0')}`,
    ts: seq,
    type,
    ...extra,
  }) as RacquetEvent;

const badminton = (gamesToWin?: number): SummaryInput => ({
  id: 'm1',
  sport_preset: 'badminton-21',
  config: gamesToWin ? { gamesToWin } : null,
  is_doubles: false,
});

const start = () =>
  ev('match.start', { serverSide: 'A', serverCourt: 'right' });
const rallies = (side: 'A' | 'B', n: number) =>
  Array.from({ length: n }, () => ev('point', { side }));

describe('matchStatusFrom', () => {
  it('is ready before any point, live after one, final when over or ended', () => {
    const zero = {
      matchOver: false,
      games: [{ a: 0, b: 0 }],
      gamesWon: { a: 0, b: 0 },
    };
    expect(matchStatusFrom(zero)).toBe('ready');
    expect(matchStatusFrom({ ...zero, games: [{ a: 1, b: 0 }] })).toBe('live');
    expect(matchStatusFrom(zero, '2026-01-01T00:00:00Z')).toBe('final');
    expect(matchStatusFrom({ ...zero, matchOver: true })).toBe('final');
  });
});

describe('summarizeMatch', () => {
  it('has no scoreline before the first rally, even with a match.start', () => {
    expect(summarizeMatch(badminton(), [start()])).toEqual({
      status: 'ready',
      scoreline: null,
      winner: null,
      gamesWon: { a: 0, b: 0 },
      games: [],
    });
  });

  it('marks an empty log final only when the row says it ended', () => {
    expect(summarizeMatch(badminton(), []).status).toBe('ready');
    expect(
      summarizeMatch({ ...badminton(), ended_at: '2026-01-01' }, []).status
    ).toBe('final');
  });

  it('prints games won and the current game for a live multi-game match', () => {
    const events = [start(), ...rallies('A', 3), ...rallies('B', 1)];
    expect(summarizeMatch(badminton(2), events)).toEqual({
      status: 'live',
      scoreline: '0–0 · 3–1',
      winner: null,
      gamesWon: { a: 0, b: 0 },
      // The game in play isn't finished.
      games: [],
    });
  });

  it('prints only the points for a single-game match', () => {
    const events = [start(), ...rallies('B', 2)];
    expect(summarizeMatch(badminton(1), events).scoreline).toBe('0–2');
  });

  it('sorts the log by id before reducing', () => {
    const events = [start(), ...rallies('A', 2)].reverse();
    expect(summarizeMatch(badminton(1), events).scoreline).toBe('2–0');
  });

  it('lists the games that were won, and not one corrected to level', () => {
    const typed = (...games: [a: number, b: number][]) =>
      ev('score.correct', { typedGames: games.map(([a, b]) => ({ a, b })) });
    const events = [
      start(),
      ...rallies('A', 21),
      ev('game.end'),
      ...rallies('A', 5),
      typed([15, 15], [5, 0]),
      ...rallies('A', 16),
      ev('game.end'),
      ...rallies('A', 21),
    ];
    expect(summarizeMatch(badminton(2), events)).toMatchObject({
      scoreline: '2–0',
      games: [
        { a: 21, b: 0 },
        { a: 21, b: 0 },
      ],
    });
  });

  it('counts the games each side has won, finished or stopped early', () => {
    const won = summarizeMatch(badminton(2), [start(), ...rallies('A', 21)]);
    expect(won.gamesWon).toEqual({ a: 1, b: 0 });
    expect(won.status).toBe('live');
    const stopped = summarizeMatch(
      { ...badminton(2), ended_at: '2026-01-01' },
      [start(), ...rallies('A', 21), ...rallies('B', 5)]
    );
    expect(stopped).toMatchObject({
      status: 'final',
      winner: null,
      gamesWon: { a: 1, b: 0 },
    });
  });
});
