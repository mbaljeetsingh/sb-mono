import { describe, expect, it } from 'vite-plus/test';
import { courtLayout, scoringZone, spotRect } from './court-layout';
import { courtSpec } from './court-spec';
import { COURT_SPORTS, type End, type Rect, type Spot } from './court-types';

const inside = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x - 1e-6 &&
  inner.y >= outer.y - 1e-6 &&
  inner.x + inner.w <= outer.x + outer.w + 1e-6 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-6;

const cx = (r: Rect) => r.x + r.w / 2;
const cy = (r: Rect) => r.y + r.h / 2;
const court = (end: End, side: 'left' | 'right'): Spot => ({
  kind: 'court',
  end,
  court: side,
});

describe('courtSpec', () => {
  it('draws badminton to BWF dimensions', () => {
    const doubles = courtSpec('badminton', true);
    expect([doubles.width, doubles.length]).toEqual([610, 1340]);
    // Doubles service court: short service line to the long service line.
    expect(doubles.station).toEqual({ x: 305, y: 868, w: 305, h: 396 });
    // Singles: inside the singles sideline, back to the back line.
    expect(courtSpec('badminton', false).station).toEqual({
      x: 305,
      y: 868,
      w: 259,
      h: 472,
    });
  });

  it('keeps every line and station on the court', () => {
    for (const id of COURT_SPORTS) {
      for (const isDoubles of [false, true]) {
        const spec = courtSpec(id, isDoubles);
        const bounds = { x: 0, y: 0, w: spec.width, h: spec.length };
        expect(inside(spec.station, bounds)).toBe(true);
        for (const { from, to } of spec.lines) {
          for (const p of [from, to]) {
            expect(inside({ ...p, w: 0, h: 0 }, bounds)).toBe(true);
          }
        }
      }
    }
  });
});

describe('spotRect', () => {
  // The mockup frames: Arjun (near) serves from his right court; Dev (far)
  // receives in his right court, diagonally opposite.
  it('puts each team’s right court on its own right in portrait', () => {
    const layout = courtLayout('badminton', true, 'portrait');
    const mid = layout.view.w / 2;
    const net = layout.view.h / 2;
    const nearRight = spotRect(layout, court('near', 'right'));
    const farRight = spotRect(layout, court('far', 'right'));
    expect(cx(nearRight) > mid && cy(nearRight) > net).toBe(true);
    expect(cx(farRight) < mid && cy(farRight) < net).toBe(true);
  });

  it('turns the court clockwise in landscape: near on the left', () => {
    const layout = courtLayout('badminton', true, 'landscape');
    const net = layout.view.w / 2;
    const mid = layout.view.h / 2;
    const nearRight = spotRect(layout, court('near', 'right'));
    const farRight = spotRect(layout, court('far', 'right'));
    expect(cx(nearRight) < net && cy(nearRight) > mid).toBe(true);
    expect(cx(farRight) > net && cy(farRight) < mid).toBe(true);
  });

  it('places every station on the court and clear of the score', () => {
    for (const id of COURT_SPORTS) {
      for (const orientation of ['portrait', 'landscape'] as const) {
        const layout = courtLayout(id, true, orientation);
        const spots: Spot[] = layout.isSquash
          ? (['box', 'back'] as const).flatMap((area) =>
              (['left', 'right'] as const).map(
                (side) => ({ kind: 'squash', area, court: side }) as Spot
              )
            )
          : (['near', 'far'] as const).flatMap((end) =>
              (['left', 'right'] as const).map((side) => court(end, side))
            );
        for (const spot of spots) {
          const rect = spotRect(layout, spot);
          expect(inside(rect, layout.court)).toBe(true);
          for (const numeral of Object.values(layout.numerals)) {
            const overlaps =
              rect.x < numeral.x + numeral.w - 1e-6 &&
              numeral.x < rect.x + rect.w - 1e-6 &&
              rect.y < numeral.y + numeral.h - 1e-6 &&
              numeral.y < rect.y + rect.h - 1e-6;
            expect(overlaps).toBe(false);
          }
        }
      }
    }
  });
});

describe('courtLayout', () => {
  it('sets the view box to the court plus margins, turned in landscape', () => {
    const portrait = courtLayout('tennis', false, 'portrait');
    const landscape = courtLayout('tennis', false, 'landscape');
    expect(landscape.view).toEqual({
      w: portrait.view.h,
      h: portrait.view.w,
    });
    expect(inside(portrait.court, { x: 0, y: 0, ...portrait.view })).toBe(true);
  });

  it('puts the bands behind the back lines, outside the court', () => {
    const layout = courtLayout('badminton', true, 'portrait');
    const { near, far } = layout.bands!;
    expect(near.y).toBeGreaterThan(layout.court.y + layout.court.h);
    expect(far.y + far.h).toBeLessThan(layout.court.y);
  });

  it('stands the posts on the sidelines when asked, keeping them in view', () => {
    const past = courtLayout('tennis', false, 'landscape');
    const on = courtLayout('tennis', false, 'landscape', {
      isNetOnSidelines: true,
    });
    expect(on.view.h).toBeLessThan(past.view.h);
    expect(on.view.w).toBe(past.view.w);
    const { from, to } = on.net!.line;
    expect([from.y, to.y].sort((a, b) => a - b)).toEqual([
      on.court.y,
      on.court.y + on.court.h,
    ]);
    expect(on.court.y).toBeGreaterThanOrEqual(on.net!.postRadius);
  });

  it('has no net or bands for squash', () => {
    const layout = courtLayout('squash', false, 'portrait');
    expect(layout.net).toBeNull();
    expect(layout.bands).toBeNull();
  });
});

describe('scoringZone', () => {
  it('splits at the net: far on top in portrait, near on the left in landscape', () => {
    const portrait = courtLayout('badminton', true, 'portrait');
    expect(scoringZone(portrait, 'far')).toEqual({ x: 0, y: 0, w: 1, h: 0.5 });
    expect(scoringZone(portrait, 'near')).toEqual({
      x: 0,
      y: 0.5,
      w: 1,
      h: 0.5,
    });
    const landscape = courtLayout('badminton', true, 'landscape');
    expect(scoringZone(landscape, 'near')).toEqual({
      x: 0,
      y: 0,
      w: 0.5,
      h: 1,
    });
  });

  it('splits squash along its half-court line, beside each score', () => {
    const layout = courtLayout('squash', false, 'portrait');
    expect(scoringZone(layout, 'near')).toEqual({ x: 0, y: 0, w: 0.5, h: 1 });
    expect(cx(layout.numerals.near)).toBeLessThan(layout.view.w / 2);
  });
});
