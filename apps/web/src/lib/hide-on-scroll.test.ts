import { describe, expect, it } from 'vite-plus/test';
import {
  SETTLE_MS,
  type ScrollTracker,
  settle,
  startTracking,
  trackScroll,
} from './hide-on-scroll';

const scrollThrough = (state: ScrollTracker, ys: number[], now: number) =>
  ys.reduce((current, y) => trackScroll(current, y, now), state);

const settled = () => startTracking(0, -SETTLE_MS);

describe('trackScroll', () => {
  it('hides after scrolling down past the trigger distance', () => {
    const state = scrollThrough(settled(), [100, 110, 120, 130], 0);
    expect(state.isHidden).toBe(true);
  });

  it('accumulates slow scrolls instead of reading per-event deltas', () => {
    const ys = Array.from({ length: 40 }, (_, i) => 100 + i);
    expect(scrollThrough(settled(), ys, 0).isHidden).toBe(true);
  });

  it('shows again after scrolling up past the trigger distance', () => {
    const hidden = scrollThrough(settled(), [100, 200, 300], 0);
    expect(hidden.isHidden).toBe(true);
    expect(scrollThrough(hidden, [290, 285], 0).isHidden).toBe(true);
    expect(scrollThrough(hidden, [290, 270], 0).isHidden).toBe(false);
  });

  it('always shows near the top', () => {
    const hidden = scrollThrough(settled(), [100, 200], 0);
    expect(trackScroll(hidden, 50, 0).isHidden).toBe(false);
  });

  it('only re-anchors inside the settle window', () => {
    const fresh = startTracking(0, 0);
    const state = scrollThrough(fresh, [500, 900], 100);
    expect(state.isHidden).toBe(false);
    expect(state.anchorY).toBe(900);
    expect(trackScroll(state, 910, SETTLE_MS + 1).isHidden).toBe(false);
    expect(trackScroll(state, 950, SETTLE_MS + 1).isHidden).toBe(true);
  });

  it('settle shows the bar and opens a new window', () => {
    const hidden = scrollThrough(settled(), [100, 300], 0);
    const next = settle(hidden, 1000);
    expect(next.isHidden).toBe(false);
    expect(trackScroll(next, 600, 1200).isHidden).toBe(false);
  });
});
