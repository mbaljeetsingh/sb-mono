import { describe, expect, it } from 'vitest';
import { SPORTS } from '@/lib/sports';
import { courtLayout, spotRect } from './court-layout';
import type { Point, Rect } from './court-types';
import {
  arrowHead,
  clipToRect,
  exitDistance,
  keepInside,
  serveArrow,
  unionRect,
} from './serve-arrow';

const layout = courtLayout('badminton', true, 'portrait');
const band = unionRect(layout.numerals.near, layout.numerals.far);
const server = spotRect(layout, { kind: 'court', end: 'near', court: 'right' });
const receiver = spotRect(layout, {
  kind: 'court',
  end: 'far',
  court: 'right',
});
const PLATE = { halfW: 100, halfH: 75 };

const crosses = (from: Point, to: Point, rect: Rect) => {
  const d = { x: to.x - from.x, y: to.y - from.y };
  const hit = clipToRect(from, d, rect);
  return hit !== null && hit[0] < 1 - 1e-6 && hit[1] > 1e-6;
};

describe('serveArrow', () => {
  it('runs server → receiver in two segments that skip the score', () => {
    const arrow = serveArrow(server, receiver, band, PLATE)!;
    expect(arrow.segments).toHaveLength(2);
    for (const { from, to } of arrow.segments) {
      expect(crosses(from, to, band)).toBe(false);
    }
    // Starts in the server's court and ends in the receiver's.
    expect(arrow.segments[0]!.from.y).toBeGreaterThan(band.y + band.h);
    expect(arrow.tip.y).toBeLessThan(band.y);
    expect(arrow.direction.y).toBeLessThan(0);
  });

  it('is one segment when nothing is in the way', () => {
    const arrow = serveArrow(server, receiver, null, PLATE)!;
    expect(arrow.segments).toHaveLength(1);
  });

  it('starts and ends just clear of both name plates', () => {
    const arrow = serveArrow(server, receiver, band, PLATE)!;
    const centre = { x: server.x + server.w / 2, y: server.y + server.h / 2 };
    const start = arrow.segments[0]!.from;
    const away = Math.hypot(start.x - centre.x, start.y - centre.y);
    expect(away).toBeGreaterThan(exitDistance(PLATE, arrow.direction));
    const rc = {
      x: receiver.x + receiver.w / 2,
      y: receiver.y + receiver.h / 2,
    };
    expect(Math.abs(arrow.tip.y - rc.y)).toBeGreaterThan(PLATE.halfH);
  });

  it('gives up when the plates would meet', () => {
    expect(
      serveArrow(server, receiver, band, { halfW: 9e3, halfH: 9e3 })
    ).toBeNull();
  });
});

describe('serveArrow across every court', () => {
  it('never puts a segment or the head on the score', () => {
    const inside = (p: Point, r: Rect) =>
      p.x > r.x + 1e-6 &&
      p.x < r.x + r.w - 1e-6 &&
      p.y > r.y + 1e-6 &&
      p.y < r.y + r.h - 1e-6;
    for (const { id } of SPORTS.filter((s) => s.id !== 'squash')) {
      for (const orientation of ['portrait', 'landscape'] as const) {
        for (const isDoubles of [false, true]) {
          const l = courtLayout(id, isDoubles, orientation);
          const avoid = unionRect(l.numerals.near, l.numerals.far);
          for (const court of ['left', 'right'] as const) {
            const s = spotRect(l, { kind: 'court', end: 'near', court });
            const r = spotRect(l, { kind: 'court', end: 'far', court });
            for (const k of [0.05, 0.15, 0.3, 0.5]) {
              const c = {
                halfW: k * l.spec.width,
                halfH: k * l.spec.width * 0.7,
              };
              const arrow = serveArrow(s, r, avoid, c);
              if (!arrow) continue;
              expect(inside(arrow.tip, avoid)).toBe(false);
              for (const seg of arrow.segments) {
                expect(crosses(seg.from, seg.to, avoid)).toBe(false);
              }
            }
          }
        }
      }
    }
  });
});

describe('keepInside', () => {
  const bounds = { x: 0, y: 0, w: 100, h: 100 };
  it('slides a rect in until the plate fits', () => {
    const moved = keepInside(
      { x: 0, y: 40, w: 20, h: 20 },
      { halfW: 30, halfH: 5 },
      bounds
    );
    expect(moved).toEqual({ x: 20, y: 40, w: 20, h: 20 });
  });
  it('leaves a rect alone when the plate already fits', () => {
    const rect = { x: 40, y: 40, w: 20, h: 20 };
    expect(keepInside(rect, { halfW: 5, halfH: 5 }, bounds)).toEqual(rect);
  });
});

describe('clipToRect', () => {
  it('returns the parameter span inside the rect, or null', () => {
    const rect = { x: 0, y: 0, w: 10, h: 10 };
    expect(clipToRect({ x: -5, y: 5 }, { x: 1, y: 0 }, rect)).toEqual([5, 15]);
    expect(clipToRect({ x: -5, y: 20 }, { x: 1, y: 0 }, rect)).toBeNull();
  });
});

describe('arrowHead', () => {
  it('points along the direction from the tip', () => {
    const [tip, a, b] = arrowHead({ x: 0, y: 0 }, { x: 0, y: -1 }, 10);
    expect(tip).toEqual({ x: 0, y: 0 });
    expect(a!.y).toBeCloseTo(10);
    expect(b!.y).toBeCloseTo(10);
    expect(a!.x).toBeCloseTo(-b!.x);
  });
});
