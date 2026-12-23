import { describe, expect, it } from 'vite-plus/test';
import {
  isNamedFor,
  isStoredAnchors,
  knownFingerprint,
  lineUpStart,
  matchWindow,
  savedNameStart,
  scoredInVideo,
  withAnchor,
} from './video-sync';

const ev = (type: string, ts: number) => ({ type, ts });

describe('matchWindow', () => {
  it('uses min/max ts, not log order', () => {
    expect(
      matchWindow([ev('point', 50), ev('point', 10), ev('point', 30)])
    ).toEqual({ startMs: 10, endMs: 50 });
    expect(matchWindow([])).toBeNull();
  });

  it('leaves out the wait before the first point and later corrections', () => {
    const log = [
      ev('match.start', 1),
      ev('point', 40),
      ev('point', 90),
      ev('sides.swap', 500),
    ];
    expect(matchWindow(log)).toEqual({ startMs: 40, endMs: 90 });
    expect(matchWindow([ev('match.start', 1)])).toBeNull();
  });
});

describe('isStoredAnchors', () => {
  const anchors = {
    0: { videoMs: 5_000, eventTs: 100_000 },
    1: { videoMs: 60_000, eventTs: 400_000 },
  };

  it('validates the stored shape', () => {
    expect(isStoredAnchors({ 'a.mp4|10': anchors })).toBe(true);
    expect(isStoredAnchors({ 'a.mp4|10': { 0: { videoMs: 'x' } } })).toBe(
      false
    );
    expect(isStoredAnchors({ videoKey: 'a', anchors: {} })).toBe(false);
  });

  it('knows a game that isn’t in the video', () => {
    expect(isStoredAnchors({ 'a.mp4|10': { ...anchors, 2: null } })).toBe(true);
  });
});

describe('scoredInVideo', () => {
  const scored = (gameIndex: number, ...seconds: number[]) =>
    seconds.map((sec) => ({ gameIndex, eventTs: sec * 1000 }));
  const points = [...scored(0, 10, 20, 30), ...scored(1, 130, 140, 150)];
  const at = (videoSec: number, eventSec: number) => ({
    videoMs: videoSec * 1000,
    eventTs: eventSec * 1000,
  });
  const placed = (anchors: Parameters<typeof scoredInVideo>[1]) =>
    [...scoredInVideo(points, anchors)].map(([{ eventTs }, ms]) => [
      eventTs / 1000,
      ms / 1000,
    ]);

  it('places each game by its own line-up', () => {
    expect(placed({ 0: at(5, 10), 1: at(60, 130) })).toEqual([
      [10, 5],
      [20, 15],
      [30, 25],
      [130, 60],
      [140, 70],
      [150, 80],
    ]);
  });

  it('leaves out a game’s first points when the camera was off for them', () => {
    // On again for game 2's third point: the others would come out in game 1…
    expect(placed({ 0: at(5, 10), 1: at(33, 150) })).toEqual([
      [10, 5],
      [20, 15],
      [30, 25],
      [150, 33],
    ]);
    // …or right after it.
    expect(placed({ 0: at(5, 10), 1: at(48, 150) }).slice(2)).toEqual([
      [30, 25],
      [150, 48],
    ]);
  });

  it('keeps them when it was on all the time', () => {
    // Lined up by its third point, a second off by eye.
    expect(placed({ 0: at(5, 10), 1: at(144, 150) }).slice(3)).toEqual([
      [130, 124],
      [140, 134],
      [150, 144],
    ]);
  });

  it('leaves out a game’s last points when they fall in the next', () => {
    expect(placed({ 0: at(5, 10), 1: at(24, 130) }).slice(0, 3)).toEqual([
      [10, 5],
      [20, 15],
      [130, 24],
    ]);
  });

  it('never places a point before the last one', () => {
    // The next game started at once, and is lined up a few seconds early.
    const quick = [...scored(0, 10), ...scored(1, 12, 20)];
    const ms = scoredInVideo(quick, { 0: at(5, 10), 1: at(11, 20) });
    expect([...ms.values()]).toEqual([5_000, 11_000]);
  });

  it('leaves out games that aren’t in the video, or not lined up yet', () => {
    expect(placed({ 0: null, 1: at(0, 130) })).toHaveLength(3);
    expect(placed({ 0: at(5, 10) })).toHaveLength(3);
    expect(placed({})).toEqual([]);
  });
});

describe('lineUpStart', () => {
  // Points at 100 s, 120 s, … of the match's own clock.
  const game = [100, 120, 140].map((s) => ({ eventTs: s * 1000 }));
  const HOUR = 3_600_000;

  it('goes by when filming started', () => {
    expect(lineUpStart(0, game, {}, 70_000, HOUR)).toEqual({
      kind: 'guess',
      index: 0,
      videoMs: 30_000,
    });
  });

  it('takes the first point the camera saw when filming started late', () => {
    // Started right after the first point: too close to call, so the second.
    expect(lineUpStart(0, game, {}, 98_000, HOUR)).toEqual({
      kind: 'guess',
      index: 1,
      videoMs: 22_000,
    });
  });

  it('goes by the nearest game lined up rather than the clock', () => {
    const anchors = {
      0: { videoMs: 1_000, eventTs: 10_000 },
      2: { videoMs: 90_000, eventTs: 200_000 },
    };
    // 110 s earlier in the video than on the clock, by game 3 (index 2).
    expect(lineUpStart(3, game, anchors, 0, HOUR)).toEqual({
      kind: 'guess',
      index: 1,
      videoMs: 10_000,
    });
    expect(lineUpStart(1, game, { 0: anchors[0] }, 0, HOUR)).toEqual({
      kind: 'guess',
      index: 0,
      videoMs: 91_000,
    });
  });

  it('takes no notice of a game that isn’t in the video', () => {
    const anchors = { 1: null, 0: { videoMs: 1_000, eventTs: 10_000 } };
    expect(lineUpStart(2, game, anchors, null, HOUR)).toEqual({
      kind: 'guess',
      index: 0,
      videoMs: 91_000,
    });
  });

  it('starts from the game’s own line-up when it is done again', () => {
    const anchors = { 0: { videoMs: 2_000, eventTs: 100_000 } };
    expect(lineUpStart(0, game, anchors, null, HOUR)).toEqual({
      kind: 'guess',
      index: 0,
      videoMs: 2_000,
    });
  });

  it('asks about the point the game was lined up by when it is done again', () => {
    // By its second point: the first was played while the camera was off, and
    // would be at 30 s, among the points of the game before.
    const anchors = { 0: { videoMs: 50_000, eventTs: 120_000 } };
    expect(lineUpStart(0, game, anchors, null, HOUR)).toEqual({
      kind: 'guess',
      index: 1,
      videoMs: 50_000,
    });
  });

  it('says when the camera was off, or when nothing tells', () => {
    expect(lineUpStart(0, game, {}, 70_000, 20_000)).toEqual({
      kind: 'outside',
    });
    expect(lineUpStart(0, game, {}, 500_000, HOUR)).toEqual({
      kind: 'outside',
    });
    expect(lineUpStart(0, game, {}, null, HOUR)).toEqual({ kind: 'unknown' });
  });
});

describe('knownFingerprint', () => {
  const linedUp = ['IMG_1.mp4|100', 'IMG_2.mp4|200'];

  it('knows a file that was renamed', () => {
    const file = { name: 'final.mp4', size: 200 };
    expect(knownFingerprint(file, linedUp)).toBe('IMG_2.mp4|200');
  });

  it('goes by the name too when it was lined up under both', () => {
    const file = { name: 'final.mp4', size: 200 };
    expect(knownFingerprint(file, [...linedUp, 'final.mp4|200'])).toBe(
      'final.mp4|200'
    );
  });

  it('goes by the later line-up of two under older names', () => {
    const file = { name: 'new.mp4', size: 200 };
    expect(knownFingerprint(file, [...linedUp, 'final.mp4|200'])).toBe(
      'final.mp4|200'
    );
  });

  it('tells pieces of a set size apart, as some cameras write them', () => {
    const size = 256 * 1024 * 1024;
    const pieces = [`piece 1.mp4|${size}`];
    expect(
      knownFingerprint({ name: 'piece 2.mp4', size }, pieces)
    ).toBeUndefined();
    expect(knownFingerprint({ name: 'piece 1.mp4', size }, pieces)).toBe(
      pieces[0]
    );
  });

  it('doesn’t know another video, even under the same name', () => {
    const file = { name: 'IMG_2.mp4', size: 1200 };
    expect(knownFingerprint(file, linedUp)).toBeUndefined();
  });
});

describe('isNamedFor', () => {
  it('finds the match’s id anywhere in the name', () => {
    const name = '2026-08-01 final 01kyxtpq35ajx29a1knmtw5hn7.mp4';
    expect(isNamedFor('01KYXTPQ35AJX29A1KNMTW5HN7', { name, size: 1 })).toBe(
      true
    );
    expect(isNamedFor('01KYXSGKMBD3QQ1604JWTG1GGC', { name, size: 1 })).toBe(
      false
    );
  });
});

describe('savedNameStart', () => {
  it('is the file’s name without the match’s id', () => {
    const id = '01KYXTPQ35AJX29A1KNMTW5HN7';
    const start = (name: string) => savedNameStart(id, { name, size: 1 });
    expect(start('_DSC2823.v2.MOV')).toBe('_DSC2823.v2');
    expect(start(`2026-08-01 22-20 ${id}.mp4`)).toBe('2026-08-01 22-20');
    expect(start(`club_${id.toLowerCase()}_final.mp4`)).toBe('club_final');
    expect(start(`${id} - final.mp4`)).toBe('final');
    expect(start(`${id}.mp4`)).toBe('match');
  });
});

describe('withAnchor', () => {
  it('puts the file lined up last at the end, with its other games', () => {
    const anchor = { videoMs: 5, eventTs: 1 };
    const stored = withAnchor(
      { a: { 0: null }, b: { 0: anchor } },
      'a',
      1,
      anchor
    );
    expect(Object.entries(stored)).toEqual([
      ['b', { 0: anchor }],
      ['a', { 0: null, 1: anchor }],
    ]);
  });
});
