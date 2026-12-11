import { describe, expect, it } from 'vite-plus/test';
import {
  PULL_MAX,
  PULL_THRESHOLD,
  isPullGesture,
  pullDistance,
  shouldRefresh,
} from './pull-to-refresh';

describe('pullDistance', () => {
  it('follows half the finger, never negative, capped', () => {
    expect(pullDistance(-20)).toBe(0);
    expect(pullDistance(0)).toBe(0);
    expect(pullDistance(40)).toBe(20);
    expect(pullDistance(1000)).toBe(PULL_MAX);
  });
});

describe('isPullGesture', () => {
  it('is a downward, mostly vertical drag', () => {
    expect(isPullGesture(0, 10)).toBe(true);
    expect(isPullGesture(-5, 10)).toBe(true);
    expect(isPullGesture(20, 10)).toBe(false);
    expect(isPullGesture(0, -10)).toBe(false);
    expect(isPullGesture(0, 0)).toBe(false);
  });
});

describe('shouldRefresh', () => {
  it('refreshes from the threshold on', () => {
    expect(shouldRefresh(PULL_THRESHOLD - 1)).toBe(false);
    expect(shouldRefresh(PULL_THRESHOLD)).toBe(true);
    // The cap leaves room past the threshold.
    expect(shouldRefresh(pullDistance(10_000))).toBe(true);
  });
});
