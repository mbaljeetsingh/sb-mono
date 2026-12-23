import { type Flight, trailAt } from './ball-path';

const LENGTH_MS = 600;
/** Reads on a green court, a white line and a bright wall alike. */
const COLOR = '#ffe500';
const EDGE = 'rgb(0 0 0 / 0.55)';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Draws where the ball flew just before `ms`, and a ring around it. */
export function drawTrail(
  context: Context,
  flights: readonly Flight[],
  ms: number,
  /** Never thinner than this at the front, however small the picture. */
  minThickness = 0
) {
  const { width, height } = context.canvas;
  const thickness = Math.max(minThickness, width * 0.0045);
  // A dark edge under all of it first, so that no piece covers another.
  const layers = [
    { color: EDGE, extra: thickness * 0.7 },
    { color: COLOR, extra: 0 },
  ];
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const flight of trailAt(flights, ms, LENGTH_MS)) {
    const trail = flight.map((spot) => ({
      x: spot.x * width,
      y: spot.y * width,
      age: (ms - spot.ms) / LENGTH_MS,
    }));
    const head = trail.at(-1)!;
    const ring = new Path2D();
    if (head.age === 0) {
      ring.arc(head.x, head.y, thickness * 2.8, 0, 2 * Math.PI);
    }
    context.save();
    // The line ends at the ring: the ball itself stays in sight.
    const outside = new Path2D(ring);
    outside.rect(0, 0, width, height);
    context.clip(outside, 'evenodd');
    for (const { color, extra } of layers) {
      context.strokeStyle = color;
      // Bends at each spot, from halfway before it to halfway after it.
      trail.forEach((spot, i) => {
        const before = trail[i - 1] ?? spot;
        const after = trail[i + 1] ?? spot;
        context.lineWidth = thickness * (1 - 0.8 * spot.age) + extra;
        context.beginPath();
        context.moveTo((before.x + spot.x) / 2, (before.y + spot.y) / 2);
        context.quadraticCurveTo(
          spot.x,
          spot.y,
          (spot.x + after.x) / 2,
          (spot.y + after.y) / 2
        );
        context.stroke();
      });
    }
    context.restore();
    for (const { color, extra } of layers) {
      context.strokeStyle = color;
      context.lineWidth = thickness * 0.7 + extra;
      context.stroke(ring);
    }
  }
  context.restore();
}
