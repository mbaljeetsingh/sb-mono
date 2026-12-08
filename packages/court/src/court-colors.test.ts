import { describe, expect, it } from 'vite-plus/test';
import { COURT_COLORS, courtColor, courtPaintTokens } from './court-colors';
import { COURT_SPORTS } from './court-types';

describe('court colours', () => {
  it('lists at least one mat for every sport, with unique ids', () => {
    for (const sport of COURT_SPORTS) {
      const ids = COURT_COLORS[sport].map((v) => v.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('falls back to the sport’s first mat for an unknown id', () => {
    expect(courtColor('badminton', 'nope').id).toBe('green');
    expect(courtColor('tennis', undefined).mat).toBe('mat-tennis-hard');
  });

  it('paints a light floor with ink numerals, red lines and an edge', () => {
    expect(courtPaintTokens('squash', 'maple')).toEqual({
      mat: 'mat-squash-maple',
      line: 'court-paint-light-floor',
      numeral: 'court-numeral-light-floor',
      edge: 'light-floor-edge',
    });
    expect(courtPaintTokens('squash', 'blue').edge).toBeNull();
  });
});
