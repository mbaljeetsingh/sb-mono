import { describe, expect, it } from 'vite-plus/test';
import type { VideoHighlightClip } from '@/lib/played-points';
import {
  buildClips,
  isStoredClips,
  manualClipAt,
  withClip,
  withoutClip,
} from './clips';
import { clipTitle } from './point-row';

const point = (over: Partial<VideoHighlightClip>): VideoHighlightClip => ({
  id: 'p1',
  kind: 'game-point',
  gameIndex: 0,
  eventTs: 0,
  startTs: 0,
  endTs: 0,
  scoreBefore: { a: 20, b: 18 },
  scoreAfter: { a: 21, b: 18 },
  scoreText: { before: '20–18', after: '21–18' },
  unit: 'game',
  side: 'A',
  gapMs: null,
  longestMs: 15_000,
  videoStartMs: 10_000,
  videoScoredMs: 16_000,
  videoEndMs: 20_000,
  ...over,
});

describe('clipTitle', () => {
  it('names each kind in the format’s unit', () => {
    expect(clipTitle(point({}))).toBe('Game 1 won');
    expect(clipTitle(point({ unit: 'set', gameIndex: 1 }))).toBe('Set 2 won');
    expect(clipTitle(point({ kind: 'point-saved', saved: 'match' }))).toBe(
      'Match point saved'
    );
  });

  it('says how many shots a long rally had, once they are counted', () => {
    const long = point({ kind: 'long-rally' });
    expect(clipTitle(long)).toBe('Long rally');
    expect(clipTitle({ ...long, shots: 9 })).toBe('Rally of about 9 shots');
  });
});

describe('buildClips', () => {
  it('puts the highlights and the clips added by hand in the video’s order', () => {
    const clips = buildClips(
      [point({}), point({ id: 'p2', side: 'B', videoStartMs: 30_000 })],
      [manualClipAt('m1', 20_000, 60_000)],
      1
    );
    expect(clips.map(({ id, side }) => [id, side])).toEqual([
      ['m1', null],
      ['p1', 'A'],
      ['p2', 'B'],
    ]);
    expect(clips[0]).toMatchObject({ startMs: 5_000, endMs: 25_000 });
  });

  it('names the game only where there are several', () => {
    const metaIn = (gameCount: number) =>
      buildClips([point({})], [], gameCount)[0]?.meta;
    expect(metaIn(1)).not.toContain('Game');
    expect(metaIn(2)).toBe(`Game 1 · ${metaIn(1)}`);
  });

  it('keeps a clip added by hand inside the video', () => {
    expect(manualClipAt('m', 2_000, 4_000)).toMatchObject({
      startMs: 0,
      endMs: 4_000,
    });
  });
});

describe('clips added by hand, as stored', () => {
  const first = manualClipAt('m1', 20_000, 60_000);
  const second = manualClipAt('m2', 40_000, 60_000);

  it('belong to their video', () => {
    const stored = withClip({ 'b.mp4|20': [second] }, 'a.mp4|10', first);
    expect(stored).toEqual({ 'a.mp4|10': [first], 'b.mp4|20': [second] });
    expect(withoutClip(stored, 'a.mp4|10', 'm1')).toEqual({
      'a.mp4|10': [],
      'b.mp4|20': [second],
    });
  });

  it('come back once, however often Undo is pressed', () => {
    const both = { 'a.mp4|10': [first, second] };
    const removed = withoutClip(both, 'a.mp4|10', 'm1');
    const undone = withClip(removed, 'a.mp4|10', first);
    expect(undone).toEqual({ 'a.mp4|10': [second, first] });
    expect(withClip(undone, 'a.mp4|10', first)).toEqual(undone);
  });

  it('are read only in the shape they are written in', () => {
    expect(isStoredClips({})).toBe(true);
    expect(isStoredClips({ 'a.mp4|10': [first, second] })).toBe(true);
    expect(isStoredClips({ 'a.mp4|10': [{ ...first, startMs: '5' }] })).toBe(
      false
    );
    expect(isStoredClips({ 'a.mp4|10': first })).toBe(false);
    expect(isStoredClips([first])).toBe(false);
    expect(isStoredClips(null)).toBe(false);
  });
});
