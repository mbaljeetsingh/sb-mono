// Where our court is in the picture and how big, from where the ball was seen
// all match long: nobody has to mark it.

import type { Flight } from './ball-path';
import { FPS, type Step } from './flight-pieces';

/** A place in the picture. */
export type Spot = { x: number; y: number };

/** In picture widths, like the ball's path. */
export type CourtInView = {
  /** Half of what was seen is left of it, half right. */
  middle: number;
  /** How far to a side most of it was. */
  reach: number;
  /** Little is seen lower than this: the ball is on the floor, or nearly. */
  low: number;
};

/** The units of the counting rules (count-shots.ts): pixels of the videos they
 *  were found on, where the ball reached this far. */
export const REACH = 227;

/** Fewer spots than a few rallies have say too little. */
const MIN_SPOTS = 300;

export const courtInView = (flights: readonly Flight[]): CourtInView | null => {
  const spots = flights.flat();
  if (spots.length < MIN_SPOTS) return null;
  const xs = spots.map(({ x }) => x).sort((a, b) => a - b);
  const ys = spots.map(({ y }) => y).sort((a, b) => a - b);
  const at = (sorted: readonly number[], share: number) =>
    sorted[Math.floor(share * (sorted.length - 1))]!;
  const middle = at(xs, 0.5);
  // The quieter side's: on the other there can be a court with a ball of its
  // own.
  const reach = Math.min(middle - at(xs, 0.1), at(xs, 0.9) - middle);
  return reach > 0 ? { middle, reach, low: at(ys, 0.9) } : null;
};

/** The flight as seen from there: the same rules then go for any camera. */
export const fromCourt = (
  flight: Flight,
  { middle, reach, low }: CourtInView
): Step[] =>
  flight.map(({ ms, x, y }) => ({
    t: (ms / 1000) * FPS,
    x: ((x - middle) / reach) * REACH,
    y: ((y - low) / reach) * REACH,
  }));

/** The other way round: where in the picture a spot of it is. */
export const inPicture = (
  { x, y }: Spot,
  { middle, reach, low }: CourtInView
): Spot => ({
  x: middle + (x / REACH) * reach,
  y: low + (y / REACH) * reach,
});
