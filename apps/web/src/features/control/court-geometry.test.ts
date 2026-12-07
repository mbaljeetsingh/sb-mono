import { describe, expect, it } from 'vitest';
import { halfGeometry, scoreFontPx } from './court-geometry';

describe('court geometry', () => {
  it('keeps the net edge open and lines measured from it', () => {
    const top = halfGeometry('badminton', 'top');
    expect(top.mat.bottom).toBe('0px');
    expect(top.boundary.borderBottomWidth).toBe('0px');
    expect(top.lines.map((l) => l.key)).toEqual([
      'service',
      'long-service',
      'centre',
      'sideline-left',
      'sideline-right',
    ]);
    expect(top.lines[0]!.style.bottom).toBe('30%');
  });

  it("puts padel's score above its deep service line", () => {
    expect(halfGeometry('padel', 'bottom').scoreBand).toEqual({ top: '69.5%' });
    expect(halfGeometry('badminton', 'left').scoreBand).toEqual({
      right: '55%',
    });
  });

  it('sizes the score from its box within bounds', () => {
    expect(scoreFontPx(0, 0, true)).toBeNull();
    expect(scoreFontPx(390, 300, true)).toBe(68);
    expect(scoreFontPx(4000, 4000, true)).toBe(128);
    expect(scoreFontPx(100, 50, true)).toBe(40);
  });
});
