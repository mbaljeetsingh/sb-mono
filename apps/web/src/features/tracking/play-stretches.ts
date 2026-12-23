// The parts of a match's video in which the ball is tracked: every point's,
// from when the last one was over. The tap that scored it says when it ended.

import type { VideoPoint } from '@/lib/played-points';

export type Stretch = { startMs: number; endMs: number };

/** After a point the shuttle is hit back to whoever serves: not play. */
const AFTER_LAST_MS = 3_500;
/** Now and then the tap comes before the shuttle is down. */
const AFTER_TAP_MS = 1_600;
/** Longer without a point is a break, not a rally. */
const LONGEST_MS = 45_000;
const SHORTEST_MS = 1_000;
/** Lined up again, the same points move a little. The rally is well inside. */
const SLACK_MS = 1_500;

/** One per point, in the video's order, like the points. */
export const playStretches = (
  points: readonly VideoPoint[],
  durationMs: number
): Stretch[] =>
  points
    .map(({ videoScoredMs }, i) => {
      const last = points[i - 1]?.videoScoredMs ?? -AFTER_LAST_MS;
      return {
        startMs: Math.max(last + AFTER_LAST_MS, videoScoredMs - LONGEST_MS),
        endMs: Math.min(videoScoredMs + AFTER_TAP_MS, durationMs),
      };
    })
    .filter(({ startMs, endMs }) => endMs - startMs >= SHORTEST_MS);

export const isSameStretch = (a: Stretch, b: Stretch): boolean =>
  a.startMs === b.startMs && a.endMs === b.endMs;

export const isOverlapping = (a: Stretch, b: Stretch): boolean =>
  a.startMs < b.endMs && b.startMs < a.endMs;

/** What is still to be tracked, first what plays next from here. */
export const stretchesLeft = (
  stretches: readonly Stretch[],
  tracked: readonly Stretch[],
  playheadMs: number
): Stretch[] => {
  const left = stretches.filter(
    ({ startMs, endMs }) =>
      !tracked.some(
        (done) =>
          done.startMs <= startMs + SLACK_MS && done.endMs >= endMs - SLACK_MS
      )
  );
  return [
    ...left.filter(({ endMs }) => endMs > playheadMs),
    ...left.filter(({ endMs }) => endMs <= playheadMs),
  ];
};
