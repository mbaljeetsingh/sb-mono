import { describe, expect, it } from 'vite-plus/test';
import type { VideoHighlightClip } from '@/lib/highlight-clips';
import { buildClipCards, clipTitle, manualClipAt } from './clip-cards';

const clip = (over: Partial<VideoHighlightClip>): VideoHighlightClip => ({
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
  videoStartMs: 10_000,
  videoEndMs: 20_000,
  ...over,
});

describe('clipTitle', () => {
  it('names each kind in the format’s unit', () => {
    expect(clipTitle(clip({}))).toBe('Game 1 won');
    expect(clipTitle(clip({ unit: 'set', gameIndex: 1 }))).toBe('Set 2 won');
    expect(clipTitle(clip({ kind: 'point-saved', saved: 'match' }))).toBe(
      'Match point saved'
    );
  });
});

describe('buildClipCards', () => {
  it('filters auto clips by side, keeps manual ones, sorts by video time', () => {
    const cards = buildClipCards(
      [clip({}), clip({ id: 'p2', side: 'B', videoStartMs: 30_000 })],
      [manualClipAt('m1', 20_000, 60_000)],
      'B'
    );
    expect(cards.map((c) => c.id)).toEqual(['m1', 'p2']);
    expect(cards[0]).toMatchObject({ startMs: 5_000, endMs: 25_000 });
  });

  it('clamps a manual clip to the video', () => {
    expect(manualClipAt('m', 2_000, 4_000)).toMatchObject({
      startMs: 0,
      endMs: 4_000,
    });
  });
});
