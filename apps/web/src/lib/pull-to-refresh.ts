// Pull-to-refresh as numbers: how far the indicator follows the finger and
// when letting go refreshes. The touch wiring is hooks/use-pull-to-refresh.ts.

/** Pull (after damping) that refreshes on release, in px. */
export const PULL_THRESHOLD = 64;
/** The indicator stops following the finger here. */
export const PULL_MAX = 96;

/** Half the finger's travel, so the pull feels weighted, capped at PULL_MAX. */
export const pullDistance = (dy: number): number =>
  dy <= 0 ? 0 : Math.min(PULL_MAX, dy / 2);

/** A drag that starts a pull: downwards, and more down than sideways. */
export const isPullGesture = (dx: number, dy: number): boolean =>
  dy > 0 && dy > Math.abs(dx);

export const shouldRefresh = (distance: number): boolean =>
  distance >= PULL_THRESHOLD;
