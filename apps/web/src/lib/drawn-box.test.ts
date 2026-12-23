import { describe, expect, it } from 'vite-plus/test';
import { drawnBox } from './drawn-box';

describe('drawnBox', () => {
  it('finds the edges of what was drawn', () => {
    // prettier-ignore
    const pixels = Uint32Array.from([
      0, 0, 0, 0, 0,
      0, 0, 7, 0, 0,
      0, 7, 0, 0, 0,
      0, 0, 0, 7, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ]);
    expect(drawnBox(pixels, 5)).toEqual({ x: 1, y: 1, width: 3, height: 3 });
  });

  it('takes the whole canvas when it is drawn to its corners', () => {
    expect(drawnBox(Uint32Array.from([7, 0, 0, 7]), 2)).toEqual({
      x: 0,
      y: 0,
      width: 2,
      height: 2,
    });
  });

  it('is null for a blank canvas', () => {
    expect(drawnBox(new Uint32Array(20), 5)).toBeNull();
  });
});
