// A flight (ball-path.ts) cut where it suddenly changes: a ball in the air goes
// along a smooth curve until something touches it.

/** `t` counts pictures, at 30 a second. `x` and `y` are in the units of the
 *  court it's seen from (court-in-view.ts). */
export type Step = { t: number; x: number; y: number };
/** One smooth curve, in time order. */
export type Piece = Step[];

export const FPS = 30;

/** How far off its curve a spot usually is. */
const SPREAD = 3;
/** Further off costs no more than this: one stray spot is no change. */
const MAX_MISS = 16;
/** What a cut costs, so that it takes more than a little noise to make one. */
const CUT_COST = 14;
const MIN_LENGTH = 4;
const MAX_LENGTH = 45;
/** From this many spots on, a curve may also bend the other way. */
const LONG = 10;

/** How badly one smooth curve fits these spots, from `from` up to `to`. */
const missOf = (steps: readonly Step[], from: number, to: number): number => {
  const count = to - from;
  const start = steps[from]!.t;
  const span = steps[to - 1]!.t - start || 1;
  const times = new Float64Array(count);
  const restX = new Float64Array(count);
  const restY = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const { t, x, y } = steps[from + i]!;
    times[i] = (t - start) / span;
    restX[i] = x;
    restY[i] = y;
  }
  // Takes out the best constant, line, parabola and so on, one by one: each
  // is made to have nothing in common with those before it.
  let last = new Float64Array(count);
  let shape = new Float64Array(count).fill(1);
  let lastSize = 1;
  for (let degree = 0; degree <= (count >= LONG ? 3 : 2); degree++) {
    let [size, middle, inX, inY] = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      const s = shape[i]!;
      size += s * s;
      middle += times[i]! * s * s;
      inX += restX[i]! * s;
      inY += restY[i]! * s;
    }
    const next = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const s = shape[i]!;
      restX[i]! -= (inX / size) * s;
      restY[i]! -= (inY / size) * s;
      next[i] =
        (times[i]! - middle / size) * s -
        (degree > 0 ? (size / lastSize) * last[i]! : 0);
    }
    [last, shape, lastSize] = [shape, next, size];
  }
  let miss = 0;
  for (let i = 0; i < count; i++) {
    const off = (restX[i]! ** 2 + restY[i]! ** 2) / SPREAD ** 2;
    miss += Math.min(off, MAX_MISS);
  }
  return miss;
};

/** The best way to cut a flight into smooth curves. */
export const cutIntoPieces = (flight: readonly Step[]): Piece[] => {
  /** Of the first so many spots: the least it costs, and where its last cut
   *  is. */
  const best = [{ cost: 0, cutAt: 0 }];
  for (let to = 1; to <= flight.length; to++) {
    best[to] = { cost: Infinity, cutAt: 0 };
    for (
      let from = Math.max(0, to - MAX_LENGTH);
      from <= to - MIN_LENGTH;
      from++
    ) {
      const before = best[from]!.cost + CUT_COST;
      if (before >= best[to]!.cost) continue;
      const cost = before + missOf(flight, from, to);
      if (cost < best[to]!.cost) best[to] = { cost, cutAt: from };
    }
  }
  const pieces: Piece[] = [];
  for (let to = flight.length; to > 0 && best[to]!.cost < Infinity;) {
    const { cutAt } = best[to]!;
    pieces.unshift(flight.slice(cutAt, to));
    to = cutAt;
  }
  return pieces;
};

type Motion = { x: number; y: number; vx: number; vy: number };

const NEAR_END = 6;

/** Where a straight line through these spots is at `t`, and how fast it goes. */
const lineAt = (steps: readonly Step[], t: number): Motion => {
  const mean = (of: (step: Step) => number) =>
    steps.reduce((sum, step) => sum + of(step), 0) / steps.length;
  const [mt, mx, my] = [mean((s) => s.t), mean((s) => s.x), mean((s) => s.y)];
  const spread = mean((s) => (s.t - mt) ** 2);
  const vx = mean((s) => (s.t - mt) * (s.x - mx)) / spread;
  const vy = mean((s) => (s.t - mt) * (s.y - my)) / spread;
  return { x: mx + vx * (t - mt), y: my + vy * (t - mt), vx, vy };
};

/** How a piece sets off; `before` it by so many pictures. */
export const setOff = (piece: Piece, before = 0): Motion =>
  lineAt(piece.slice(0, NEAR_END), piece[0]!.t - before);

/** How a piece ends; `after` it by so many pictures. */
export const comeIn = (piece: Piece, after = 0): Motion =>
  lineAt(piece.slice(-NEAR_END), piece.at(-1)!.t + after);
