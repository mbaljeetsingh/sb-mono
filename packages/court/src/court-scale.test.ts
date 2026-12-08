import { describe, expect, it } from 'vite-plus/test';
import { courtLayout } from './court-layout';
import { fitCourt, linePx, numeralPx } from './court-scale';

describe('fitCourt', () => {
  it('fits the view box inside the box, keeping its shape', () => {
    const fit = fitCourt({ w: 100, h: 200 }, { width: 300, height: 300 })!;
    expect(fit).toEqual({ px: 1.5, width: 150, height: 300 });
    expect(fitCourt({ w: 1, h: 1 }, { width: 0, height: 10 })).toBeNull();
  });
});

describe('sizes', () => {
  it('caps the score on deep service boxes', () => {
    const layout = courtLayout('tennis', false, 'portrait');
    const px = 216 / 1097;
    expect(numeralPx(layout.numerals.near, px, '15', 216)).toBe(90);
  });

  it('keeps lines between 1.5 and 3 px', () => {
    expect(linePx(100)).toBe(1.5);
    expect(linePx(260)).toBeCloseTo(1.95);
    expect(linePx(2000)).toBe(3);
  });

  it('sizes the score like the 360 px mockup: about 100 px', () => {
    const layout = courtLayout('badminton', true, 'portrait');
    const px = 260 / 610;
    const size = numeralPx(layout.numerals.near, px, '14', 260);
    expect(size).toBeGreaterThan(95);
    expect(size).toBeLessThan(110);
  });

  it('shrinks for longer labels across a narrow area', () => {
    const layout = courtLayout('badminton', true, 'landscape');
    const two = numeralPx(layout.numerals.near, 0.4, '14', 244);
    const three = numeralPx(layout.numerals.near, 0.4, '100', 244);
    expect(three).toBeLessThan(two);
  });
});
