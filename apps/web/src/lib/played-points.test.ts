// Points run against the real badminton reducer — the score context on a card
// ("20–18 → 21–18") must be what the engine says, not a parallel tally. A
// synthetic BO3 match exercises every kind of highlight: game winners, the
// match winner, long-rally gaps, and the anchor mapping into video time.

import { getPreset } from '@sb/engine';
import type { RacquetEvent } from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import {
  buildPlayedPoints,
  type GamePair,
  isHighlight,
  playedGames,
  pointsInVideo,
  withRallies,
} from './played-points';
import type { Anchor } from './video-sync';

const buildHighlightClips = (...args: Parameters<typeof buildPlayedPoints>) =>
  buildPlayedPoints(...args).filter(isHighlight);

/** Longer than any of these matches. */
const HOUR_MS = 3_600_000;

const T0 = 1_700_000_000_000;
const { reducer, config } = getPreset('badminton-21');

let seq = 0;
const ev = (
  secondsIntoEvents: number,
  partial: Record<string, unknown>
): RacquetEvent =>
  ({
    id: String(++seq).padStart(10, '0'),
    ts: T0 + secondsIntoEvents * 1000,
    ...partial,
  }) as RacquetEvent;

/**
 * Build a straight-sets match: A wins two 21–0 games. Points land every
 * `gapSec` seconds; `slowRallies` maps a point's ordinal within its game
 * (1-based) to a longer gap for that point.
 */
const straightSetsMatch = (
  gapSec = 20,
  slowRallies: Record<number, Record<number, number>> = {}
): RacquetEvent[] => {
  seq = 0;
  const events: RacquetEvent[] = [
    ev(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
  ];
  let t = 10;
  for (let game = 0; game < 2; game++) {
    for (let point = 1; point <= 21; point++) {
      t += slowRallies[game]?.[point] ?? gapSec;
      events.push(ev(t, { type: 'point', side: 'A' }));
    }
    if (game === 0) {
      t += 120; // interval between games
      events.push(ev(t, { type: 'game.end' }));
    }
  }
  return events;
};

describe('highlights', () => {
  it('finds the game winner and the match winner with engine-true scores', () => {
    const events = straightSetsMatch();
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 0,
    });

    expect(clips.map((c) => c.kind)).toEqual(['game-point', 'match-point']);

    const [g1, mp] = clips;
    expect(g1!.gameIndex).toBe(0);
    expect(g1!.scoreBefore).toEqual({ a: 20, b: 0 });
    expect(g1!.scoreAfter).toEqual({ a: 21, b: 0 });

    expect(mp!.gameIndex).toBe(1);
    expect(mp!.scoreBefore).toEqual({ a: 20, b: 0 });
    expect(mp!.scoreAfter).toEqual({ a: 21, b: 0 });
    expect(mp!.side).toBe('A');
  });

  it('has the last point of a game that is ended at 7–0', () => {
    const tableTennis = getPreset('table-tennis');
    const sevenNil = (from: number) => [
      ...Array.from({ length: 7 }, (_, i) =>
        ev(from + i * 20, { type: 'point', side: 'A' })
      ),
      ev(from + 130, { type: 'game.mercy' }),
    ];
    const events = [
      ev(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
      ...sevenNil(20),
      ev(200, { type: 'game.end' }),
      ...sevenNil(220),
    ];
    const clips = buildHighlightClips(
      events,
      tableTennis.reducer,
      { ...tableTennis.config, gamesToWin: 2 },
      { maxRallies: 0 }
    );
    expect(clips.map((c) => [c.kind, c.gameIndex, c.scoreText.after])).toEqual([
      ['game-point', 0, '7–0'],
      ['match-point', 1, '7–0'],
    ]);
  });

  it('has no last point of a game that was typed to 7–0 and ended there', () => {
    const tableTennis = getPreset('table-tennis');
    const sevenNil = { a: 7, b: 0 };
    const typed = (ts: number, typedGames: GamePair[]) =>
      ev(ts, { type: 'score.correct', typedGames });
    const events = [
      ev(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
      ev(20, { type: 'point', side: 'B' }),
      typed(30, [sevenNil]),
      ev(40, { type: 'game.mercy' }),
      ev(60, { type: 'game.end' }),
      typed(70, [sevenNil, sevenNil]),
      ev(80, { type: 'game.mercy' }),
    ];
    const config = { ...tableTennis.config, gamesToWin: 2 };
    expect(tableTennis.reducer([...events], config).winner).toBe('A');
    const clips = buildHighlightClips(events, tableTennis.reducer, config, {
      maxRallies: 0,
    });
    expect(clips).toEqual([]);
  });

  it('picks the longest gaps as rallies, capped at maxRallies, skipping game winners', () => {
    // Three slow points in game 1 (60s, 45s, 90s) plus a slow game-winning
    // point — the winner must come out as game-point, not double-count as a
    // rally, and only the top two gaps survive maxRallies: 2.
    const events = straightSetsMatch(20, {
      0: { 5: 60, 12: 45, 17: 90, 21: 70 },
    });
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 2,
    });

    const rallies = clips.filter((c) => c.kind === 'long-rally');
    expect(rallies.map((r) => r.gapMs)).toEqual([60_000, 90_000]); // eventTs order
    expect(clips.filter((c) => c.kind === 'game-point')).toHaveLength(1);
    expect(clips.filter((c) => c.kind === 'match-point')).toHaveLength(1);
  });

  it('never reaches a clip window back into the previous rally', () => {
    const events = straightSetsMatch(20, { 0: { 5: 60 } });
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 1,
    });
    const rally = clips.find((c) => c.kind === 'long-rally');
    expect(rally).toBeDefined();
    // Gap 60s − 8s reset estimate = 52s, clamped to the 40s max lookback.
    expect(rally!.eventTs - rally!.startTs).toBe(40_000);
    // A routine 20s gap gets gap − 8s reset estimate = 12s of lookback, which
    // already clears the previous point — the 1s floor doesn't bite.
    const gameWinner = clips.find((c) => c.kind === 'game-point');
    expect(gameWinner!.eventTs - gameWinner!.startTs).toBe(12_000);
  });

  it('classifies saves and clutch points through a deuce battle', () => {
    // Game 1: 19–19 built point by point, then a finish that walks through
    // every clutch shape: 20–19 (A at GP) → B saves → 20–20 deuce → A wins a
    // clutch point → 21–20 (A at GP again) → B saves → 21–21 deuce → clutch
    // point for A → 22–21 → A converts 23–21. Game 2: A to 20–0 (match
    // point), B saves one, A converts.
    seq = 0;
    const events: RacquetEvent[] = [
      ev(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
    ];
    let t = 10;
    const point = (side: 'A' | 'B') => {
      t += 20;
      events.push(ev(t, { type: 'point', side }));
    };
    for (let i = 0; i < 19; i++) point('A');
    for (let i = 0; i < 19; i++) point('B');
    point('A'); // 20–19
    point('B'); // save → 20–20
    point('A'); // clutch → 21–20
    point('B'); // save → 21–21
    point('A'); // clutch → 22–21
    point('A'); // game point → 23–21
    t += 120;
    events.push(ev(t, { type: 'game.end' }));
    for (let i = 0; i < 20; i++) point('A'); // 20–0, match point
    point('B'); // match point saved → 20–1
    point('A'); // match won → 21–1

    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 0,
    });
    expect(clips.map((c) => c.kind)).toEqual([
      'point-saved',
      'clutch',
      'point-saved',
      'clutch',
      'game-point',
      'point-saved',
      'match-point',
    ]);
    expect(clips.map((c) => c.saved)).toEqual([
      'game',
      undefined,
      'game',
      undefined,
      undefined,
      'match',
      undefined,
    ]);
    // Saves credit the rally winner, not the side whose point was erased.
    expect(clips[0]!.side).toBe('B');
    expect(clips[0]!.scoreBefore).toEqual({ a: 20, b: 19 });
    expect(clips[0]!.scoreAfter).toEqual({ a: 20, b: 20 });
    expect(clips[5]!.gameIndex).toBe(1);
    expect(clips[5]!.scoreBefore).toEqual({ a: 20, b: 0 });
  });

  it("a game's first point uses the default lookback and reports no gap", () => {
    // Make game 2's first point slow enough to be a rally candidate — it
    // must not be one, because there is no previous point to measure from.
    const events = straightSetsMatch(20, { 1: { 1: 90 } });
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 5,
    });
    const game2FirstPoint = clips.find(
      (c) => c.gameIndex === 1 && c.kind === 'long-rally' && c.gapMs === null
    );
    expect(game2FirstPoint).toBeUndefined();
  });
});

describe('pointsInVideo', () => {
  it('maps through per-game anchors and drops unanchored games', () => {
    const events = straightSetsMatch();
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 0,
    });
    const game1FirstPointTs = T0 + 30_000; // t=10 start + 20s gap
    const anchors: Record<number, Anchor> = {
      // First point of game 1 at 25s of video.
      0: { videoMs: 25_000, eventTs: game1FirstPointTs },
    };

    const video = pointsInVideo(clips, anchors, HOUR_MS);
    expect(video).toHaveLength(1); // match point (game 2) dropped — no anchor
    expect(video[0]!.kind).toBe('game-point');

    const gameWinner = clips.find((c) => c.kind === 'game-point');
    const expectedStart = 25_000 + (gameWinner!.startTs - game1FirstPointTs);
    expect(video[0]!.videoStartMs).toBe(expectedStart);
    expect(video[0]!.videoEndMs - video[0]!.videoStartMs).toBe(
      gameWinner!.endTs - gameWinner!.startTs
    );
  });

  it('clamps a window that starts before the video and drops one that collapses', () => {
    const events = straightSetsMatch();
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 0,
    });
    const gameWinner = clips.find((c) => c.kind === 'game-point');
    // Anchor the game winner's point 2s into the video: the 21s lookback
    // clamps to 0 but the window survives; anchoring it at −10s collapses it.
    const survives = pointsInVideo(
      [gameWinner!],
      { 0: { videoMs: 2_000, eventTs: gameWinner!.eventTs } },
      HOUR_MS
    );
    expect(survives[0]!.videoStartMs).toBe(0);

    const collapsed = pointsInVideo(
      [gameWinner!],
      { 0: { videoMs: -10_000, eventTs: gameWinner!.eventTs } },
      HOUR_MS
    );
    expect(collapsed).toHaveLength(0);
  });

  it('stops where the camera did', () => {
    const points = buildPlayedPoints(straightSetsMatch(), reducer, config);
    const anchors = { 0: { videoMs: 30_000, eventTs: points[0]!.eventTs } };
    // Points every 20 s from 30 s in.
    const scoredIn = (durationMs: number) =>
      pointsInVideo(points, anchors, durationMs).map((p) => p.videoScoredMs);
    expect(scoredIn(100_000)).toEqual([30_000, 50_000, 70_000, 90_000]);
    // Stopped as the rally ended, just before it was scored: still in it.
    expect(scoredIn(108_000)).toEqual([
      30_000, 50_000, 70_000, 90_000, 110_000,
    ]);
    expect(pointsInVideo(points, anchors, 108_000).at(-1)).toMatchObject({
      videoStartMs: 98_000,
      videoEndMs: 108_000,
    });
  });

  it('starts a game’s first point after the last game was over', () => {
    const points = buildPlayedPoints(straightSetsMatch(), reducer, config);
    const [last, first] = [points[20]!, points[21]!];
    // Game 2's first point is scored 7 s after game 1's last, which is less
    // than how far back a first point goes.
    const video = pointsInVideo(
      points,
      {
        0: { videoMs: 500_000, eventTs: last.eventTs },
        1: { videoMs: 507_000, eventTs: first.eventTs },
      },
      HOUR_MS
    );
    expect(video).toHaveLength(42);
    expect(video[21]).toMatchObject({
      id: first.id,
      videoStartMs: 501_000,
      videoScoredMs: 507_000,
    });
    // In the order played, which is the video's.
    const starts = video.map(({ videoStartMs }) => videoStartMs);
    expect(starts).toEqual([...starts].sort((x, y) => x - y));
  });

  it('leaves out a point played wholly after the camera stopped', () => {
    // Every 3 s from 30 s in. The third is scored within the few seconds that
    // still count, but its rally only starts at 34 s.
    const points = buildPlayedPoints(straightSetsMatch(3), reducer, config);
    const anchors = { 0: { videoMs: 30_000, eventTs: points[0]!.eventTs } };
    const video = pointsInVideo(points, anchors, 33_500);
    expect(video.map((p) => p.videoScoredMs)).toEqual([30_000, 33_000]);
    expect(video.every((p) => p.videoStartMs < p.videoEndMs)).toBe(true);
  });
});

describe('withRallies', () => {
  // A point every 20 s from 30 s in; the 5th took longest by the clock.
  const played = buildPlayedPoints(
    straightSetsMatch(20, { 0: { 5: 60 } }),
    reducer,
    config
  );
  const points = pointsInVideo(
    played,
    { 0: { videoMs: 30_000, eventTs: played[0]!.eventTs } },
    HOUR_MS
  );
  /** Seen from 9 s before the point is scored until 1 s after, when it's down. */
  const rally = (point: { videoScoredMs: number }, count: number | null) => ({
    startMs: point.videoScoredMs - 9_000,
    downMs: point.videoScoredMs + 500,
    endMs: point.videoScoredMs + 1_000,
    shots: count === null ? null : Array.from({ length: count }),
  });
  const counted = (counts: Record<number, number | null>) =>
    withRallies(
      points,
      new Map(
        Object.entries(counts).map(([i, count]) => {
          const point = points[Number(i)]!;
          return [point.id, rally(point, count)];
        })
      )
    );
  const longIn = (list: readonly { kind: string | null }[]) =>
    list.flatMap(({ kind }, i) => (kind === 'long-rally' ? [i] : []));

  it('changes nothing until the rallies are counted', () => {
    expect(counted({})).toEqual(points);
    expect(longIn(counted({}))).toEqual([4]);
  });

  it('picks the long rallies by shots, not by time', () => {
    const list = counted({ 0: 6, 1: 9, 2: 5, 4: 3 });
    expect(longIn(list)).toEqual([0, 1]);
    expect(list[1]).toMatchObject({ shots: 9, kind: 'long-rally' });
    expect(list[4]).toMatchObject({ shots: 3, kind: null });
    expect(list[3]?.shots).toBeUndefined();
  });

  it('keeps at most five, the longest', () => {
    const list = counted({ 0: 6, 1: 7, 2: 8, 3: 9, 4: 10, 5: 11 });
    expect(longIn(list)).toEqual([1, 2, 3, 4, 5]);
  });

  it('leaves what a point is better known for', () => {
    const list = counted({ 20: 12 });
    expect(list[20]).toMatchObject({ kind: 'game-point', shots: 12 });
  });

  it('plays a point when its rally was, counted or not', () => {
    const list = counted({ 1: 6, 2: null });
    // Scored at 50 s and 70 s.
    expect(list[1]).toMatchObject({ videoStartMs: 41_000, videoEndMs: 51_000 });
    expect(list[2]).toMatchObject({ videoStartMs: 61_000, videoEndMs: 71_000 });
    expect(list[2]?.shots).toBeUndefined();
    expect(list[3]).toEqual(points[3]);
  });

  it('scores a point tapped late when its rally is over', () => {
    const [first] = points as [(typeof points)[number]];
    const scoredWith = (downMs: number) =>
      withRallies(
        points,
        new Map([[first.id, { ...rally(first, 6), downMs }]])
      )[0]!.videoScoredMs;
    // Tapped at 30 s.
    expect(scoredWith(24_000)).toBe(24_000);
    expect(scoredWith(31_000)).toBe(30_000);
  });
});

describe('buildPlayedPoints', () => {
  it('knows since when each rally can have been played', () => {
    // The first game's first point comes 30 s after the match was started, the
    // second's 5 s after the game was.
    const points = buildPlayedPoints(
      straightSetsMatch(20, { 0: { 2: 40 }, 1: { 1: 5 } }),
      reducer,
      config
    );
    expect([0, 1, 21, 22].map((i) => points[i]!.longestMs)).toEqual([
      30_000, 40_000, 15_000, 20_000,
    ]);
  });

  it('lists every point once, highlight or not', () => {
    const points = buildPlayedPoints(
      straightSetsMatch(20, { 0: { 5: 60 } }),
      reducer,
      config
    );
    expect(points).toHaveLength(42);
    expect(new Set(points.map((p) => p.id)).size).toBe(42);
    expect(points[0]).toMatchObject({
      kind: null,
      side: 'A',
      scoreText: { before: '0–0', after: '1–0' },
    });
    expect(points[4]?.kind).toBe('long-rally');
    expect(points[20]?.kind).toBe('game-point');
  });

  it('groups by game', () => {
    const games = playedGames(
      buildPlayedPoints(straightSetsMatch(), reducer, config)
    );
    expect(games.map((g) => [g.index, g.points.length])).toEqual([
      [0, 21],
      [1, 21],
    ]);
  });

  it('leaves out a point tapped after the match was won', () => {
    const events = straightSetsMatch();
    const extra = ev(9_999, { type: 'point', side: 'B' });
    expect(
      buildPlayedPoints([...events, extra], reducer, config).at(-1)
    ).toMatchObject({ kind: 'match-point', side: 'A' });
  });
});

// Under tennis scoring a `state.games` entry is a SET, so a rally that doesn't
// finish a game leaves it untouched — cards built from that pair claimed an
// unchanged score ("3–3 → 3–3") for most of a match, and called the set a game.
describe('highlights — tennis scoring', () => {
  const tennis = getPreset('tennis-official');

  /** Rallies to `side`, from a fresh match with A serving. */
  const rallies = (sides: ('A' | 'B')[]): RacquetEvent[] => {
    seq = 0;
    const events: RacquetEvent[] = [
      ev(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
    ];
    sides.forEach((side, i) => {
      events.push(ev(10 + i * 20, { type: 'point', side }));
    });
    return events;
  };

  it('labels the rally on the point ladder, not the set tally', () => {
    // 40–40, then A takes the advantage: a deuce clip, whose score has to read
    // "40–40 → AD–40" (the label is always A–B) rather than the set's
    // untouched "0–0 → 0–0".
    const events = rallies(['A', 'A', 'A', 'B', 'B', 'B', 'A']);
    const clips = buildHighlightClips(events, tennis.reducer, tennis.config, {
      maxRallies: 0,
    });
    const clutch = clips.find((c) => c.kind === 'clutch');
    expect(clutch).toBeDefined();
    expect(clutch?.scoreText).toEqual({ before: '40–40', after: 'AD–40' });
    expect(clutch?.unit).toBe('set');
  });

  it('reports the unit as "game" for a rally-scored format', () => {
    const events = straightSetsMatch();
    const clips = buildHighlightClips(events, reducer, config, {
      maxRallies: 0,
    });
    expect(clips[0]?.unit).toBe('game');
    // Rally scoring's label is exactly what the raw pair rendered before.
    expect(clips[0]?.scoreText).toEqual({ before: '20–0', after: '21–0' });
  });
});
