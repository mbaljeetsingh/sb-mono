import type { Point, Rect, Segment } from './court-types';

// The serve arrow runs from the server's court to the receiver's, the way the
// BWF umpire tablet draws it, and breaks around the painted score so it never
// crosses the numerals. Everything here is view-space geometry; stroke and
// arrowhead sizes come from the component, which knows the pixel scale.

export type ServeArrow = {
  /** One segment, or two when the line passes through the score. */
  segments: Segment[];
  tip: Point;
  /** Unit vector along the arrow, server → receiver. */
  direction: Point;
};

/** Half the size of what stands at each end (a name plate and its chip),
 *  in view units: the arrow starts and ends just clear of it. */
export type Clearance = { halfW: number; halfH: number };

const GAP = 0.06; // of the clearance, between the plate and the arrow

const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const along = (p: Point, d: Point, t: number): Point => ({
  x: p.x + d.x * t,
  y: p.y + d.y * t,
});

/** Liang–Barsky: the parameter range [t0, t1] of p + t·d inside `rect`, or
 *  null if the line misses it. */
export function clipToRect(
  p: Point,
  d: Point,
  rect: Rect
): [number, number] | null {
  let t0 = Number.NEGATIVE_INFINITY;
  let t1 = Number.POSITIVE_INFINITY;
  const edges: [number, number][] = [
    [-d.x, p.x - rect.x],
    [d.x, rect.x + rect.w - p.x],
    [-d.y, p.y - rect.y],
    [d.y, rect.y + rect.h - p.y],
  ];
  for (const [q, r] of edges) {
    if (q === 0) {
      if (r < 0) return null;
      continue;
    }
    const t = r / q;
    if (q < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  return t0 <= t1 ? [t0, t1] : null;
}

/** How far from a centre, along `d`, the line leaves a box of these half
 *  extents. */
export function exitDistance(c: Clearance, d: Point): number {
  const byW = d.x === 0 ? Number.POSITIVE_INFINITY : c.halfW / Math.abs(d.x);
  const byH = d.y === 0 ? Number.POSITIVE_INFINITY : c.halfH / Math.abs(d.y);
  return Math.min(byW, byH);
}

export function serveArrow(
  server: Rect,
  receiver: Rect,
  avoid: Rect | null,
  clearance: Clearance
): ServeArrow | null {
  const from = centre(server);
  const to = centre(receiver);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return null;
  const direction = {
    x: (to.x - from.x) / length,
    y: (to.y - from.y) / length,
  };
  const clear = exitDistance(clearance, direction) * (1 + GAP);
  const start = clear;
  const end = length - clear;
  if (end <= start) return null;

  const hole = avoid ? clipToRect(from, direction, avoid) : null;
  // A clearance that ends inside the score would put the head on a numeral.
  if (hole && end >= hole[0] && end <= hole[1]) return null;
  const spans: [number, number][] =
    hole && hole[0] < end && hole[1] > start
      ? [
          [start, Math.max(start, hole[0])],
          [Math.min(end, hole[1]), end],
        ]
      : [[start, end]];
  return {
    segments: spans
      .filter(([a, b]) => b - a > 1e-6)
      .map(([a, b]) => ({
        from: along(from, direction, a),
        to: along(from, direction, b),
      })),
    tip: along(from, direction, end),
    direction,
  };
}

/** `rect` moved, keeping its size, so that a plate of `clearance` centred
 *  in it stays inside `bounds`: squash's small service box would otherwise
 *  hang the server's plate off the court. */
export function keepInside(
  rect: Rect,
  clearance: Clearance,
  bounds: Rect
): Rect {
  const shift = (
    start: number,
    size: number,
    half: number,
    lo: number,
    hi: number
  ) => {
    const c = start + size / 2;
    const min = lo + half;
    const max = hi - half;
    const clamped = min > max ? (lo + hi) / 2 : Math.min(max, Math.max(min, c));
    return clamped - c;
  };
  return {
    ...rect,
    x:
      rect.x +
      shift(rect.x, rect.w, clearance.halfW, bounds.x, bounds.x + bounds.w),
    y:
      rect.y +
      shift(rect.y, rect.h, clearance.halfH, bounds.y, bounds.y + bounds.h),
  };
}

/** A filled arrowhead with its point at `tip`, `size` long. */
export function arrowHead(tip: Point, direction: Point, size: number): Point[] {
  const back = along(tip, direction, -size);
  const normal = { x: -direction.y, y: direction.x };
  const half = size * 0.55;
  return [tip, along(back, normal, half), along(back, normal, -half)];
}

/** The smallest rect holding both: the band the two scores are painted in. */
export function unionRect(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}
