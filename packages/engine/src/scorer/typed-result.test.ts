import { describe, expect, it } from 'vite-plus/test';
import { getPreset } from '../registry';
import { reduceRacquet, summarizeMatch } from '../index';
import type { RacquetEvent } from '../sports/racquet-shared';
import {
  canTypeResult,
  checkTypedResult,
  finalGameWinner,
  isTypedLog,
  typedResultConfig,
} from './typed-result';

const bwf = typedResultConfig('badminton-21', 2);
const single = typedResultConfig('badminton-21', 1);

describe('finalGameWinner', () => {
  it('takes classic squash set two (to 10 from 8–all)', () => {
    const classic = typedResultConfig('squash-classic', 3);
    expect(finalGameWinner({ a: 9, b: 8 }, classic)).toBe('A');
    expect(finalGameWinner({ a: 10, b: 8 }, classic)).toBe('A');
    expect(finalGameWinner({ a: 9, b: 10 }, classic)).toBe('B');
    // Set two is only from 8–all: 10–7 ended at 9–7.
    expect(finalGameWinner({ a: 10, b: 7 }, classic)).toBeNull();
  });

  it('tells a typed-in log from a played one', () => {
    expect(
      isTypedLog([
        { type: 'match.start' },
        { type: 'score.correct', reason: 'typed' } as { type: string },
      ])
    ).toBe(true);
    expect(
      isTypedLog([{ type: 'match.start' }, { type: 'score.correct' }])
    ).toBe(false);
  });

  it('accepts a game that ended on its last point', () => {
    expect(finalGameWinner({ a: 21, b: 15 }, bwf)).toBe('A');
    expect(finalGameWinner({ a: 22, b: 24 }, bwf)).toBe('B');
    expect(finalGameWinner({ a: 30, b: 29 }, bwf)).toBe('A');
  });

  it('takes 7–0 in table tennis, where many clubs end the game', () => {
    for (const preset of ['table-tennis', 'table-tennis-21']) {
      const cfg = typedResultConfig(preset, 1);
      expect(finalGameWinner({ a: 7, b: 0 }, cfg)).toBe('A');
      expect(finalGameWinner({ a: 0, b: 7 }, cfg)).toBe('B');
      expect(finalGameWinner({ a: 7, b: 1 }, cfg)).toBeNull();
      expect(finalGameWinner({ a: 8, b: 0 }, cfg)).toBeNull();
      // Without the house rule, played on to the end.
      const to = cfg.pointsPerGame;
      expect(finalGameWinner({ a: to, b: 0 }, cfg)).toBe('A');
    }
    expect(finalGameWinner({ a: 7, b: 0 }, single)).toBeNull();
  });

  it('refuses unfinished and overshot games', () => {
    expect(finalGameWinner({ a: 20, b: 19 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: 21, b: 20 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: 25, b: 3 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: 24, b: 20 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: 31, b: 29 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: -1, b: 21 }, bwf)).toBeNull();
    expect(finalGameWinner({ a: 21.5, b: 3 }, bwf)).toBeNull();
  });
});

describe('checkTypedResult', () => {
  it('reads a three-game match', () => {
    const result = checkTypedResult(
      [
        { a: 21, b: 17 },
        { a: 19, b: 21 },
        { a: 21, b: 15 },
      ],
      bwf
    );
    expect(result).toEqual({
      ok: true,
      games: [
        { a: 21, b: 17 },
        { a: 19, b: 21 },
        { a: 21, b: 15 },
      ],
      gamesWon: { a: 2, b: 1 },
      winner: 'A',
    });
  });

  it('reads a single game', () => {
    const result = checkTypedResult([{ a: 18, b: 21 }], single);
    expect(result.ok && result.winner).toBe('B');
  });

  it('needs the match decided, and nothing after it', () => {
    expect(checkTypedResult([{ a: 21, b: 17 }], bwf).ok).toBe(false);
    expect(
      checkTypedResult(
        [
          { a: 21, b: 17 },
          { a: 21, b: 10 },
          { a: 21, b: 12 },
        ],
        bwf
      ).ok
    ).toBe(false);
    expect(checkTypedResult([], bwf).ok).toBe(false);
  });

  it('names the game that is wrong', () => {
    const result = checkTypedResult(
      [
        { a: 21, b: 17 },
        { a: 25, b: 3 },
      ],
      bwf
    );
    expect(result).toEqual({
      ok: false,
      reason: "Game 2: 25–3 isn't a finished game to 21.",
    });
  });

  it('follows side-out formats and refuses tennis-style ones', () => {
    const pickleball = typedResultConfig('pickleball-official', 1);
    expect(canTypeResult(pickleball)).toBe(true);
    expect(checkTypedResult([{ a: 11, b: 9 }], pickleball).ok).toBe(true);
    expect(checkTypedResult([{ a: 11, b: 10 }], pickleball).ok).toBe(false);
    const tennis = typedResultConfig('tennis-official', 2);
    expect(canTypeResult(tennis)).toBe(false);
    expect(checkTypedResult([{ a: 6, b: 4 }], tennis).ok).toBe(false);
  });

  it('takes a match stopped before it was decided only when allowed', () => {
    const games = [{ a: 21, b: 17 }];
    expect(checkTypedResult(games, bwf).ok).toBe(false);
    const stopped = checkTypedResult(games, bwf, { isStopAllowed: true });
    expect(stopped).toEqual({
      ok: true,
      games,
      gamesWon: { a: 1, b: 0 },
      winner: null,
    });
    const level = checkTypedResult([...games, { a: 15, b: 21 }], bwf, {
      isStopAllowed: true,
    });
    expect(level.ok && level.winner).toBe(null);
    // Still no game after the one that won it.
    expect(
      checkTypedResult(
        [
          { a: 21, b: 17 },
          { a: 21, b: 15 },
          { a: 21, b: 3 },
        ],
        bwf,
        { isStopAllowed: true }
      ).ok
    ).toBe(false);
  });

  it('replays as a finished match through score.correct', () => {
    const result = checkTypedResult(
      [
        { a: 21, b: 17 },
        { a: 19, b: 21 },
        { a: 21, b: 15 },
      ],
      bwf
    );
    if (!result.ok) throw new Error(result.reason);
    const events: RacquetEvent[] = [
      {
        id: '01A',
        ts: 1,
        type: 'match.start',
        serverSide: 'A',
        serverCourt: 'right',
        isDoubles: true,
      },
      {
        id: '01B',
        ts: 2,
        type: 'score.correct',
        games: result.games,
        gamesWon: result.gamesWon,
      },
    ];
    const state = reduceRacquet(events, { ...bwf, doubles: true });
    expect(state.matchOver).toBe(true);
    expect(state.winner).toBe('A');
    const summary = summarizeMatch(
      {
        id: 'm',
        sport_preset: 'badminton-21',
        config: { gamesToWin: 2 },
        is_doubles: true,
      },
      events
    );
    expect(summary).toEqual({
      status: 'final',
      scoreline: '2–1',
      winner: 'A',
      gamesWon: { a: 2, b: 1 },
      games: [
        { a: 21, b: 17 },
        { a: 19, b: 21 },
        { a: 21, b: 15 },
      ],
    });
    expect(getPreset('badminton-21').config.pointsPerGame).toBe(21);
  });

  it('replays a typed 7–0 as a finished match', () => {
    // The format itself plays on, so the winner is the one saved with it.
    const result = checkTypedResult(
      [{ a: 0, b: 7 }],
      typedResultConfig('table-tennis-21', 1)
    );
    if (!result.ok) throw new Error(result.reason);
    const summary = summarizeMatch(
      {
        id: 'm',
        sport_preset: 'table-tennis-21',
        config: { gamesToWin: 1 },
        is_doubles: false,
      },
      [
        {
          id: '01A',
          ts: 1,
          type: 'match.start',
          serverSide: 'A',
          serverCourt: 'right',
          isDoubles: false,
        },
        {
          id: '01B',
          ts: 2,
          type: 'score.correct',
          games: result.games,
          gamesWon: result.gamesWon,
          reason: 'typed',
        },
      ]
    );
    expect(summary).toEqual({
      status: 'final',
      scoreline: '0–7',
      winner: 'B',
      gamesWon: { a: 0, b: 1 },
      games: [{ a: 0, b: 7 }],
      isTyped: true,
    });
  });

  it('replays a typed fix over the first score, and says it was typed', () => {
    const start: RacquetEvent = {
      id: '01A',
      ts: 1,
      type: 'match.start',
      serverSide: 'A',
      serverCourt: 'right',
      isDoubles: true,
    };
    const typed = (id: string, a: number, b: number): RacquetEvent => ({
      id,
      ts: 2,
      type: 'score.correct',
      games: [{ a, b }],
      gamesWon: a > b ? { a: 1, b: 0 } : { a: 0, b: 1 },
      reason: 'typed',
    });
    const match = {
      id: 'm',
      sport_preset: 'badminton-21',
      config: { gamesToWin: 1 },
      is_doubles: true,
      ended_at: '2026-12-12T10:00:00Z',
    };
    // Given out of order: the later id wins.
    const summary = summarizeMatch(match, [
      typed('01C', 19, 21),
      start,
      typed('01B', 21, 17),
    ]);
    expect(summary).toMatchObject({
      winner: 'B',
      games: [{ a: 19, b: 21 }],
      isTyped: true,
    });
    expect(summarizeMatch(match, [start]).isTyped).toBeUndefined();
  });
});
