// How many shots a rally had, from where the ball flew (ball-path.ts). A shot is
// a sudden change of flight that sends the ball up, or back the other way. The
// rules were found on badminton matches filmed from behind the court, 14
// rallies of which were counted by hand (__golden__).

import type { Flight } from './ball-path';
import {
  type CourtInView,
  fromCourt,
  inPicture,
  REACH,
  type Spot,
} from './court-in-view';
import {
  comeIn,
  cutIntoPieces,
  FPS,
  type Piece,
  setOff,
  type Step,
} from './flight-pieces';

/** `at` is in picture widths, like the ball's path; null when it wasn't seen. */
type Shot = { ms: number; at: Spot | null };
/** Its shots, in order. How many is close, not exact. */
export type Rally = readonly Shot[];

/** Not where the ball also bounces: that looks like a shot. */
export const canCountShots = (sport: string): boolean => sport === 'badminton';

/** One ball's flight, piece by piece. */
type Chain = Piece[];
/** A ball that was played, and when and where it was hit. */
type Play = { chain: Chain; shots: Step[] };
/** A step's time, and its place if that was seen. */
type Hit = { t: number; at: Step | null };

const pictures = (seconds: number) => seconds * FPS;
const toMs = (t: number) => (t / FPS) * 1000;
const startOf = (chain: Chain) => chain[0]![0]!.t;
const endOf = (chain: Chain) => chain.at(-1)!.at(-1)!.t;

/** How far off it a piece goes on from another; null when it can't be the same
 *  ball. */
const misfit = (from: Piece, to: Piece): number | null => {
  const gap = to[0]!.t - from.at(-1)!.t;
  if (gap < -pictures(0.07) || gap > pictures(1)) return null;
  // Where each has it, halfway across the gap.
  const half = Math.min(gap / 2, pictures(0.12));
  const [a, b] = [comeIn(from, half), setOff(to, half)];
  const apart = Math.hypot(a.x - b.x, a.y - b.y);
  return apart < 100 + 380 * Math.max(gap / FPS, 0) ? apart : null;
};

/** Puts the pieces (by when they start) together, longest chains first. */
const chainsOf = (pieces: readonly Piece[]): Chain[] => {
  const best = pieces.map((piece) => ({ worth: piece.length, before: -1 }));
  pieces.forEach((to, j) => {
    for (let i = 0; i < j; i++) {
      const apart = misfit(pieces[i]!, to);
      if (apart === null) continue;
      const worth = best[i]!.worth + to.length - apart / 12;
      if (worth > best[j]!.worth) best[j] = { worth, before: i };
    }
  });
  const isUsed = new Set<number>();
  const ends = [...best.keys()].sort((a, b) => best[b]!.worth - best[a]!.worth);
  return ends.flatMap((end) => {
    const chain: Chain = [];
    for (let i = end; i !== -1 && !isUsed.has(i); i = best[i]!.before) {
      isUsed.add(i);
      chain.unshift(pieces[i]!);
    }
    return chain.length > 0 ? [chain] : [];
  });
};

/** On the floor, or nearly, and hardly moving after: out of play. */
const isDead = (y: number, after: readonly Step[]): boolean => {
  if (y < 0) return false;
  if (after.length < 2) return true;
  const xs = after.map((step) => step.x);
  const up = after[0]!.y - Math.min(...after.map((step) => step.y));
  return up < 60 && Math.max(...xs) - Math.min(...xs) < 150;
};

/** When and where a ball was hit. */
const shotsIn = (chain: Chain): Step[] => {
  const shots: Step[] = [];
  const [first] = chain;
  // It sets off going up: the serve, or a shot that wasn't seen.
  if (setOff(first!).vy < -2) shots.push(first![0]!);
  chain.slice(1).forEach((to, i) => {
    const from = chain[i]!;
    const [a, b] = [comeIn(from), setOff(to)];
    const isTurn = Math.hypot(a.vx - b.vx, a.vy - b.vy) > 5;
    const isUp = b.vy < a.vy - 2.5;
    const isBack = a.vx * b.vx < 0 && Math.abs(a.vx - b.vx) > 3;
    if (!isTurn || !(isUp || isBack)) return;
    const [last, next] = [from.at(-1)!, to[0]!];
    shots.push({
      t: (last.t + next.t) / 2,
      x: (last.x + next.x) / 2,
      y: (last.y + next.y) / 2,
    });
  });
  const steps = chain.flat();
  return shots.filter(({ t, y }, i) => {
    const until = Math.min(shots[i + 1]?.t ?? Infinity, t + pictures(0.8));
    const after = steps.filter((step) => step.t > t && step.t <= until);
    // Without the first: it's hardly off the racket.
    return !isDead(y, after.slice(1));
  });
};

/** Every ball played on our court, by when it's first seen. */
const playsIn = (flights: readonly Flight[], court: CourtInView): Play[] => {
  const pieces = flights
    .flatMap((flight) => cutIntoPieces(fromCourt(flight, court)))
    .sort((a, b) => a[0]!.t - b[0]!.t);
  return chainsOf(pieces)
    .filter((chain) => chain.flat().some(({ x }) => Math.abs(x) < REACH))
    .map((chain) => ({ chain, shots: shotsIn(chain) }))
    .filter(({ shots }) => shots.length > 0)
    .sort((a, b) => startOf(a.chain) - startOf(b.chain));
};

/** It went one way, wasn't seen, and came back: someone hit it. */
const unseenShots = (plays: readonly Play[]): number[] =>
  plays.slice(1).flatMap(({ chain: to }, i) => {
    const from = plays[i]!.chain;
    const gap = startOf(to) - endOf(from);
    const [away, back] = [comeIn(from.at(-1)!).vx, setOff(to[0]!).vx];
    const isBack =
      away * back < 0 && Math.min(Math.abs(away), Math.abs(back)) > 3;
    return gap >= 0 && gap < pictures(1.6) && isBack
      ? [(endOf(from) + startOf(to)) / 2]
      : [];
  });

/** A shot takes this long only when it goes high, or was the last one. */
const LONG_APART = pictures(2.2);
/** Down, and nobody has hit it for so long. */
const DOWN_FOR = pictures(0.7);

/** Did it land between two hits? Then the second is a pass, for the next serve.
 *  A high shot goes out of the picture upwards, and comes down on a racket: it
 *  has to be seen coming down. */
const hasLanded = (steps: readonly Step[], from: number, to: number) => {
  if (to - from < LONG_APART) return false;
  const seen = steps.filter(({ t }) => t >= from && t <= to);
  const before = (step: Step, time: number) =>
    seen.findLast(({ t }) => t <= step.t - pictures(time));
  // Lying on the floor it's seen too.
  const flying = seen.filter((step) => {
    const last = before(step, 0.3);
    return !last || Math.hypot(step.x - last.x, step.y - last.y) > 15;
  });
  return flying.some((step, i) => {
    const isLeft = (flying[i + 1]?.t ?? to) - step.t > DOWN_FOR;
    if (!isLeft) return false;
    const isFalling = step.y > (before(step, 0.1)?.y ?? Infinity);
    // On its way up again it has bounced.
    const wasHigher = seen.some(({ t, y }) => t < step.t && y < step.y);
    return isFalling || (step.y > 0 && wasHigher);
  });
};

/** Nobody hits it back faster than this. */
const MIN_APART = pictures(0.25);
/** Longer without a shot, and the rally is over. */
const MAX_APART = pictures(3);
/** Fewer are as often a longer rally that was hardly seen. */
const MIN_SHOTS = 3;

/**
 * The rally that made a point, among all that flew until it was scored: the
 * one with most shots, for the others are passes back to the server. Null when
 * too little of it was seen to tell.
 */
export const rallyIn = (
  flights: readonly Flight[],
  court: CourtInView,
  scoredMs: number
): Rally | null => {
  const plays = playsIn(flights, court);
  const seen = plays.flatMap(({ shots }) => shots);
  const unseen = unseenShots(plays).filter((t) =>
    seen.every((shot) => Math.abs(shot.t - t) > pictures(0.35))
  );
  const hits: Hit[] = [
    ...seen.map((at) => ({ t: at.t, at })),
    ...unseen.map((t) => ({ t, at: null })),
  ].sort((a, b) => a.t - b.t);
  const steps = flights
    .flatMap((flight) => fromCourt(flight, court))
    .sort((a, b) => a.t - b.t);
  const rallies: Hit[][] = [];
  hits.forEach((hit, i) => {
    const apart = hit.t - (hits[i - 1]?.t ?? -Infinity);
    const last = rallies.at(-1)?.at(-1);
    if (apart > MAX_APART || !last || hasLanded(steps, last.t, hit.t)) {
      rallies.push([hit]);
    } else if (apart > MIN_APART) rallies.at(-1)!.push(hit);
  });
  const rally = rallies
    .filter(([first]) => toMs(first!.t) < scoredMs)
    .reduce((most, one) => (one.length < most.length ? most : one), []);
  if (rally.length < MIN_SHOTS) return null;
  return rally.map(({ t, at }) => ({
    ms: toMs(t),
    at: at && inPicture(at, court),
  }));
};
