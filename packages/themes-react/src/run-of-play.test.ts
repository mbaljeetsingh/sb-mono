import {
  getPreset,
  type RacquetEvent,
  type SideId,
  type SportPresetId,
} from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import { runOfPlay } from './run-of-play';

type NewEvent = RacquetEvent extends infer E
  ? E extends RacquetEvent
    ? Omit<E, 'id' | 'ts'>
    : never
  : never;

const log = (events: NewEvent[]) =>
  events.map((e, i) => ({ ...e, id: `e${i}`, ts: i }) as RacquetEvent);
const start = (): NewEvent => ({
  type: 'match.start',
  serverSide: 'A',
  serverCourt: 'right',
});
const rally = (side: SideId): NewEvent => ({ type: 'point', side });
const rallies = (winners: string) =>
  winners.split('').map((w) => rally(w as SideId));
const run = (preset: SportPresetId, events: NewEvent[]) =>
  runOfPlay(log(events), getPreset(preset).config);

describe('runOfPlay', () => {
  it('marks every rally of the game in play, in order', () => {
    expect(run('badminton-21', [start(), ...rallies('ABBA')])).toEqual({
      marks: ['a', 'b', 'b', 'a'],
      intervalAfter: null,
    });
  });

  it('starts a fresh strip when the next game starts', () => {
    const game1 = rallies('A'.repeat(21));
    expect(run('badminton-21', [start(), ...game1, ...rallies('BA')])).toEqual({
      marks: ['b', 'a'],
      intervalAfter: null,
    });
  });

  it('keeps the finished game on show between games', () => {
    const result = run('badminton-21', [start(), ...rallies('A'.repeat(21))]);
    expect(result?.marks).toHaveLength(21);
  });

  it('marks the interval after the rally that reaches it', () => {
    const result = run('badminton-21', [
      start(),
      ...rallies('BB'),
      ...rallies('A'.repeat(11)),
      rally('B'),
    ]);
    expect(result?.intervalAfter).toBe(13);
    expect(result?.marks).toHaveLength(14);
  });

  it('gives a red card to the opponent, and ignores a yellow', () => {
    const result = run('badminton-21', [
      start(),
      rally('A'),
      { type: 'penalty', side: 'A', card: 'yellow' },
      { type: 'penalty', side: 'A', card: 'red' },
    ]);
    expect(result?.marks).toEqual(['a', 'b']);
  });

  it('counts side-outs as rallies under side-out scoring', () => {
    const result = run('pickleball-official', [start(), ...rallies('ABBA')]);
    expect(result?.marks).toEqual(['a', 'b', 'b', 'a']);
  });

  it.each([
    ['while it is played', 'ABA'],
    ['once it is won', 'A'.repeat(21)],
  ])('starts over when a game is reset %s', (_, played) => {
    const reset: NewEvent = {
      type: 'score.correct',
      games: [{ a: 0, b: 0 }],
      gamesWon: { a: 0, b: 0 },
      opensGame: true,
    };
    const events = [start(), ...rallies(played), reset];
    expect(run('badminton-21', events)).toEqual({
      marks: [],
      intervalAfter: null,
    });
    expect(run('badminton-21', [...events, ...rallies('BA')])?.marks).toEqual([
      'b',
      'a',
    ]);
  });

  it('keeps the rallies of a game corrected at the start of the next', () => {
    const correct = (
      games: { a: number; b: number }[],
      gamesWon: { a: number; b: number }
    ): NewEvent => ({ type: 'score.correct', games, gamesWon });
    const nextGame = [
      { a: 21, b: 1 },
      { a: 0, b: 0 },
    ];
    const events = [
      start(),
      ...rallies('A'.repeat(21)),
      { type: 'game.end' } as const,
      correct(nextGame, { a: 1, b: 0 }),
    ];
    expect(run('badminton-21', events)?.marks).toEqual([]);
    // It wasn't over after all.
    const back = correct([{ a: 20, b: 1 }], { a: 0, b: 0 });
    expect(run('badminton-21', [...events, back])?.marks).toHaveLength(21);
  });

  it('has nothing for a result typed in after the match', () => {
    const typed: NewEvent = {
      type: 'score.correct',
      games: [
        { a: 21, b: 17 },
        { a: 21, b: 15 },
      ],
      gamesWon: { a: 2, b: 0 },
      reason: 'typed',
    };
    expect(run('badminton-21', [start(), typed])).toBeNull();
  });

  it('has nothing for a typed result stopped early', () => {
    const typed: NewEvent = {
      type: 'score.correct',
      games: [
        { a: 21, b: 17 },
        { a: 15, b: 21 },
      ],
      gamesWon: { a: 1, b: 1 },
      reason: 'typed',
    };
    expect(run('badminton-21', [start(), typed])).toBeNull();
  });

  it('keeps an empty strip while a live match waits for its first rally', () => {
    expect(run('badminton-21', [start()])).toEqual({
      marks: [],
      intervalAfter: null,
    });
  });

  it('has nothing for tennis-tier scoring', () => {
    expect(run('tennis-official', [start(), ...rallies('AAAA')])).toBeNull();
  });

  it('replays a long match quickly', () => {
    const games = [
      ...rallies('AB'.repeat(20)),
      ...rallies('AA'),
      ...rallies('BA'.repeat(20)),
      ...rallies('BB'),
      ...rallies('AB'.repeat(20)),
      ...rallies('AA'),
    ];
    const t0 = performance.now();
    const result = run('badminton-21', [start(), ...games]);
    expect(result?.marks).toHaveLength(42);
    expect(performance.now() - t0).toBeLessThan(250);
  });
});
