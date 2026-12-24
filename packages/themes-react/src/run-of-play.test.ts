import {
  getPreset,
  type RacquetEvent,
  resetGame,
  type ScoreChange,
  type SideId,
  type SportPresetId,
  typeScore,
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

  describe('when the score is set by hand', () => {
    const { config } = getPreset('badminton-21');
    const WON = 'A'.repeat(21);
    /** Rallies by who won them, and "|" for the next game. */
    const played = (line: string): NewEvent[] =>
      line
        .split('')
        .map((c) => (c === '|' ? { type: 'game.end' } : rally(c as SideId)));
    const marks = (
      before: string,
      set: (events: RacquetEvent[]) => ScoreChange,
      after = ''
    ) => {
      const { log: kept, event } = set(log([start(), ...played(before)]));
      const events = [...kept, ...(event ? [event] : []), ...played(after)];
      return run('badminton-21', events)?.marks;
    };
    const reset = (events: RacquetEvent[]) => resetGame(events, config);
    const type =
      (...games: [a: number, b: number][]) =>
      (events: RacquetEvent[]) =>
        typeScore(
          events,
          config,
          games.map(([a, b]) => ({ a, b }))
        );

    it.each([
      ['while it is played', 'ABA'],
      ['once it is won', WON],
    ])('starts over when a game is reset %s', (_, before) => {
      expect(marks(before, reset)).toEqual([]);
      expect(marks(before, reset, 'BA')).toEqual(['b', 'a']);
    });

    it('goes by the game on show, not by how many are won', () => {
      const level = type([15, 15], [1, 2]);
      expect(marks(`${WON}|BAB`, level)).toEqual(['b', 'a', 'b']);
      // Game 2 is over, with no rally in it.
      expect(marks(`${WON}|`, type([21, 0], [2, 21]))).toEqual([]);
      const emptied = type([21, 0], [0, 0], [1, 2]);
      expect(marks(`${WON}|${'B'.repeat(21)}|BAB`, emptied)).toEqual([
        'b',
        'a',
        'b',
      ]);
    });

    it('goes back to the rallies of a game that is not over after all', () => {
      const back = type([20, 0], [0, 0]);
      expect(marks(`${WON}|BAB`, back)).toHaveLength(21);
      expect(marks(`${WON}|BAB`, back, 'A|A')).toEqual(['a']);
      expect(marks(`${WON}|BAB`, back, 'AA')).toEqual(['a']);
    });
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
