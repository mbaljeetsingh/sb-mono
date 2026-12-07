// The TV court is tilted with a CSS perspective, but the name plates stand
// upright on it, so they are placed in screen space: this maps a point on the
// flat court to where the tilted court shows it, using the same maths as
// `perspective(P) rotateX(θ)` about the court's centre.

import type { Point } from '@sb/court';

export type Tilt = {
  /** Degrees the court leans back. */
  angle: number;
  /** The perspective distance, in the same units as the court box. */
  perspective: number;
};

export type Projected = Point & {
  /** How much nearer (> 1) or further (< 1) than the court's centre line the
   *  point sits; plates scale by it. */
  scale: number;
};

/** `p` is in the court box's own units, origin at its top-left. */
export function project(
  p: Point,
  box: { x: number; y: number; w: number; h: number },
  tilt: Tilt
): Projected {
  const rad = (tilt.angle * Math.PI) / 180;
  const dx = p.x - box.w / 2;
  const dy = p.y - box.h / 2;
  const z = dy * Math.sin(rad);
  const scale = tilt.perspective / (tilt.perspective - z);
  return {
    x: box.x + box.w / 2 + dx * scale,
    y: box.y + box.h / 2 + dy * Math.cos(rad) * scale,
    scale,
  };
}
