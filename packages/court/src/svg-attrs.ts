import type { Point, Rect } from './court-types';

// Geometry → SVG attribute values, for any SVG renderer (React DOM,
// react-native-svg, a theme's own markup).

/** A polygon or polyline's `points` attribute. */
export const svgPoints = (points: readonly Point[]): string =>
  points.map((p) => `${p.x},${p.y}`).join(' ');

/** A <rect>'s position and size. */
export const svgBox = (r: Rect) => ({
  x: r.x,
  y: r.y,
  width: r.w,
  height: r.h,
});

/** A rect shrunk by `by` on every side, never below zero size. */
export const insetRect = (r: Rect, by: number): Rect => ({
  x: r.x + by,
  y: r.y + by,
  w: Math.max(0, r.w - 2 * by),
  h: Math.max(0, r.h - 2 * by),
});
