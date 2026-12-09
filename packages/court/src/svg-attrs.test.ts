import { describe, expect, it } from 'vite-plus/test';
import { insetRect, svgBox, svgPoints } from './svg-attrs';

describe('svg attrs', () => {
  it('writes points and boxes', () => {
    expect(
      svgPoints([
        { x: 0, y: 1 },
        { x: 2, y: 3 },
      ])
    ).toBe('0,1 2,3');
    expect(svgBox({ x: 1, y: 2, w: 3, h: 4 })).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
    });
  });

  it('insets without going negative', () => {
    expect(insetRect({ x: 0, y: 0, w: 10, h: 4 }, 1)).toEqual({
      x: 1,
      y: 1,
      w: 8,
      h: 2,
    });
    expect(insetRect({ x: 0, y: 0, w: 1, h: 1 }, 2).w).toBe(0);
  });
});
