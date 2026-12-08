// Hide-on-scroll for the floating mobile tab bar (Reddit / iOS Safari
// pattern): tuck away while scrolling down, return on scroll up. The trigger
// is the distance travelled since the last change of direction, not per-event
// deltas, which never add up on slow scrolls. Near the top it always shows.
// Programmatic jumps (scroll restoration on navigation) are not gestures, so a
// route change opens a settle window that only re-anchors.

export const SHOW_NEAR_TOP = 80;
export const TRIGGER_DISTANCE = 24;
export const SETTLE_MS = 700;

export type ScrollTracker = {
  anchorY: number;
  lastY: number;
  isHidden: boolean;
  settleUntil: number;
};

export const startTracking = (y: number, now: number): ScrollTracker => ({
  anchorY: y,
  lastY: y,
  isHidden: false,
  settleUntil: now + SETTLE_MS,
});

/** A route change: show the bar and ignore scrolling for a moment. */
export const settle = (state: ScrollTracker, now: number): ScrollTracker => ({
  ...state,
  isHidden: false,
  settleUntil: now + SETTLE_MS,
});

export function trackScroll(
  state: ScrollTracker,
  y: number,
  now: number
): ScrollTracker {
  if (y === state.lastY) return state;
  if (now < state.settleUntil) return { ...state, anchorY: y, lastY: y };
  const isGoingDown = y > state.lastY;
  const wasGoingDown = state.lastY > state.anchorY;
  const anchorY = isGoingDown === wasGoingDown ? state.anchorY : state.lastY;
  let { isHidden } = state;
  if (y < SHOW_NEAR_TOP) isHidden = false;
  else if (y - anchorY > TRIGGER_DISTANCE) isHidden = true;
  else if (anchorY - y > TRIGGER_DISTANCE) isHidden = false;
  return { ...state, anchorY, lastY: y, isHidden };
}
