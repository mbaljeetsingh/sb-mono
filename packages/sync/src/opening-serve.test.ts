import { describe, expect, it } from 'vite-plus/test';
import { handOpeningServe, takeOpeningServe } from './opening-serve';

describe('opening serve', () => {
  it('hands B over once, then falls back to A', () => {
    handOpeningServe('m1', 'B');
    expect(takeOpeningServe('m1')).toBe('B');
    expect(takeOpeningServe('m1')).toBe('A');
  });

  it('defaults to A for a match setup never named', () => {
    expect(takeOpeningServe('m2')).toBe('A');
  });
});
