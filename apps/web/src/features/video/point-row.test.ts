// Rows are made from the real reducers: what a point's row says has to be
// the score the match page showed.

import { getPreset, type RacquetEvent } from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import { buildPlayedPoints, type PlayedPoint } from '@/lib/played-points';
import { pointRow } from './point-row';

const rows = (preset: string, sides: string) => {
  const { reducer, config } = getPreset(preset);
  const events = [
    { type: 'match.start', serverSide: 'A', serverCourt: 'right' },
    ...Array.from(sides, (side) => ({ type: 'point', side })),
  ].map((event, i) => ({ ...event, id: `e${i}`, ts: i * 1000 }));
  return buildPlayedPoints(events as RacquetEvent[], reducer, config).map(
    (point) => {
      const { score, note } = pointRow(point);
      return note ? `${score} ${note}` : score;
    }
  );
};

describe('pointRow', () => {
  it('shows the score each rally made', () => {
    expect(rows('badminton-21', 'AAB')).toEqual(['1–0', '2–0', '2–1']);
  });

  it('shows the set’s games when a tennis game is won', () => {
    expect(rows('tennis-official', 'AABAAB')).toEqual([
      '15–0',
      '30–0',
      '30–15',
      '40–15',
      '1–0 Game',
      '0–15',
    ]);
  });

  it('names a tennis game point saved', () => {
    expect(rows('tennis-official', 'AAAB').at(-1)).toBe(
      '40–15 Game point saved'
    );
  });

  it('leaves a counted long rally to its shots', () => {
    const point = {
      kind: 'long-rally',
      unit: 'game',
      scoreBefore: { a: 0, b: 0 },
      scoreAfter: { a: 1, b: 0 },
      scoreText: { before: '0–0', after: '1–0' },
    } as PlayedPoint;
    expect(pointRow(point).note).toBe('Long rally');
    expect(pointRow({ ...point, shots: 9 }).note).toBeNull();
  });

  it('says when a rally scored nothing', () => {
    expect(rows('pickleball-official', 'ABB')).toEqual([
      '1–0',
      '1–0 No point',
      '1–1',
    ]);
  });
});
