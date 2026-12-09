import { describe, expect, it } from 'vite-plus/test';
import {
  courtColorVariants,
  courtPaint,
  courtSurfaceClass,
} from './court-colors';
import { SPORTS } from '@sb/sync';

describe('courtPaint', () => {
  it('falls back to the sport’s first mat for an unknown id', () => {
    expect(courtPaint('badminton', 'nope').mat).toBe(
      'var(--mat-badminton-green)'
    );
    expect(courtSurfaceClass('tennis', undefined)).toBe('bg-court-tennis');
  });

  it('paints maple with ink numerals, red lines and an edge', () => {
    const paint = courtPaint('squash', 'maple');
    expect(paint.numeral).toBe('var(--court-numeral-light-floor)');
    expect(paint.line).toBe('var(--court-paint-light-floor)');
    expect(paint.edge).toBe('var(--light-floor-edge)');
  });

  it('paints every other mat white with no edge', () => {
    for (const { id } of SPORTS) {
      for (const variant of courtColorVariants[id]) {
        if (variant.isLightFloor) continue;
        const paint = courtPaint(id, variant.id);
        expect(paint).toMatchObject({
          line: 'var(--court-paint)',
          edge: 'transparent',
        });
        expect(paint.mat).toMatch(/^var\(--mat-[a-z-]+\)$/);
      }
    }
  });
});
