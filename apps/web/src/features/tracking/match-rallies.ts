// The rallies of a match, once the whole of its video is tracked: when each was
// played, and its shots.

import type { VideoPoint } from '@/lib/played-points';
import type { Flight } from './ball-path';
import type { Track } from './ball-tracker.worker';
import { type Rally, rallyIn } from './count-shots';
import { courtInView } from './court-in-view';
import {
  isCovered,
  isOverlapping,
  pointStretches,
  type Stretch,
} from './play-stretches';

/** From a moment before its serve until one after the shuttle is down. */
export type PlayedRally = Stretch & {
  downMs: number;
  /** Null when too few were seen to count them. */
  shots: Rally | null;
  /** Flown before or after a counted rally, to whoever serves. */
  passes: readonly Flight[];
};

/** By the id of the point it made. */
export type Rallies = ReadonlyMap<string, PlayedRally>;

const BEFORE_MS = 2_000;
/** Of a rally that was hardly seen, the start may be missing. */
const BEFORE_UNCOUNTED_MS = 4_000;
/** From the last shot: it still has to land, or one more wasn't seen. */
const LANDING_MS = 2_500;
/** To see the new score. */
const AFTER_MS = 1_500;
/** The last shot can go out of the picture, and be seen again this late. */
const BACK_IN_VIEW_MS = 2_000;
const BEFORE_SERVE_MS = 500;
/** Not seen for longer, it was another rally, or a pass to the server. */
const LONGEST_UNSEEN_MS = 4_000;

const spanOf = (flight: Flight): Stretch => ({
  startMs: flight[0]!.ms,
  endMs: flight.at(-1)!.ms,
});

/** How long the shuttle flew around these shots, whatever moments it wasn't
 *  seen: more of the rally's shots may have been missed at either end. */
const flownAround = (
  shots: Rally,
  flown: readonly Stretch[],
  scoredMs: number
): Stretch => {
  let [startMs, endMs] = [shots[0]!.ms, shots.at(-1)!.ms];
  for (const flight of flown.toSorted((a, b) => b.startMs - a.startMs)) {
    const isNear = startMs - flight.endMs < LONGEST_UNSEEN_MS;
    if (flight.startMs < startMs && isNear) startMs = flight.startMs;
  }
  for (const flight of flown.toSorted((a, b) => a.startMs - b.startMs)) {
    const isNear = flight.startMs - endMs < LONGEST_UNSEEN_MS;
    // Hit back after the tap, it's surely a pass.
    const isPlay = isNear && flight.startMs < scoredMs;
    if (flight.endMs > endMs && isPlay) endMs = flight.endMs;
  }
  return { startMs, endMs };
};

const playedRally = (
  { videoStartMs, videoScoredMs, videoEndMs }: VideoPoint,
  flights: readonly Flight[],
  shots: Rally | null
): PlayedRally => {
  const flown = flights.map(spanOf);
  if (shots) {
    const servedMs = shots[0]!.ms - BEFORE_SERVE_MS;
    const overMs = shots.at(-1)!.ms + BACK_IN_VIEW_MS;
    const { startMs, endMs } = flownAround(shots, flown, videoScoredMs);
    const downMs = Math.max(shots.at(-1)!.ms + LANDING_MS, endMs);
    return {
      startMs: Math.max(0, startMs - BEFORE_MS),
      downMs,
      endMs: Math.min(videoEndMs, downMs + AFTER_MS),
      shots,
      passes: flights.filter((_, i) => {
        const flight = flown[i]!;
        return flight.endMs < servedMs || flight.startMs > overMs;
      }),
    };
  }
  // As the taps have it, less the wait until the shuttle is seen.
  const seenMs = flown
    .map(({ startMs }) => startMs)
    .filter((ms) => ms >= videoStartMs && ms < videoScoredMs);
  const firstMs = seenMs.length > 0 ? Math.min(...seenMs) : videoStartMs;
  return {
    startMs: Math.max(videoStartMs, firstMs - BEFORE_UNCOUNTED_MS),
    downMs: videoScoredMs,
    endMs: videoEndMs,
    shots,
    passes: [],
  };
};

export const matchRallies = (
  points: readonly VideoPoint[],
  tracks: readonly Track[],
  durationMs: number
): Rallies => {
  // Filmed with a moving camera, nothing is where it seems.
  const still = tracks.filter(({ isCameraMoving }) => !isCameraMoving);
  const court = courtInView(still.flatMap(({ flights }) => flights));
  if (!court) return new Map();
  const rallies = pointStretches(points, durationMs).flatMap(
    ({ point, stretch }) => {
      const track = still.find((done) => isCovered(stretch, done.stretch));
      if (!track) return [];
      // It can start before the last point was over, if that was lined up later.
      const flights = track.flights.filter((flight) =>
        isOverlapping(stretch, spanOf(flight))
      );
      const shots = rallyIn(flights, court, point.videoScoredMs);
      const rally = playedRally(point, flights, shots);
      return [[point.id, rally] as const];
    }
  );
  // With none to count, what was seen may not be play at all.
  return new Map(rallies.some(([, { shots }]) => shots) ? rallies : []);
};
