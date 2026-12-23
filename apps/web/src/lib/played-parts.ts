// A match's video without the breaks between its points.

/** A part of a video. */
export type Part = { startMs: number; endMs: number };

/** A shorter break isn't worth a jump. */
const SHORTEST_BREAK_MS = 2_000;
/** A jump can land a little before the moment asked for. */
const SLACK_MS = 500;

/** What these windows cover, in the video's order. */
export const playedParts = (windows: readonly Part[]): Part[] => {
  const parts: Part[] = [];
  const inOrder = [...windows].sort((a, b) => a.startMs - b.startMs);
  for (const { startMs, endMs } of inOrder) {
    const last = parts.at(-1);
    if (last && startMs < last.endMs + SHORTEST_BREAK_MS) {
      last.endMs = Math.max(last.endMs, endMs);
    } else parts.push({ startMs, endMs });
  }
  return parts;
};

/** In a break: where the next part starts. */
export const afterBreak = (
  parts: readonly Part[],
  ms: number
): number | null => {
  const next = parts.find(({ endMs }) => endMs > ms);
  return next && next.startMs > ms + SLACK_MS ? next.startMs : null;
};

/** A step on or back from a moment of the video, by so much of what's played:
 *  over the breaks, as if they weren't there. */
export const stepInParts = (
  parts: readonly Part[],
  fromMs: number,
  byMs: number
): number => {
  // The video runs on after the last part.
  const spans = parts.map(({ startMs, endMs }, i) => ({
    startMs,
    endMs: i < parts.length - 1 ? endMs : Infinity,
  }));
  let leftMs = byMs;
  for (const { startMs, endMs } of spans) {
    leftMs += Math.max(0, Math.min(fromMs, endMs) - startMs);
  }
  for (const { startMs, endMs } of spans) {
    if (leftMs < endMs - startMs) return startMs + Math.max(0, leftMs);
    leftMs -= endMs - startMs;
  }
  return fromMs + byMs;
};

/** When a moment comes with only the parts left, one after the other; null for
 *  one in a break. */
export const placeInParts = (
  parts: readonly Part[],
  ms: number
): number | null => {
  let beforeMs = 0;
  for (const { startMs, endMs } of parts) {
    if (ms < startMs) return null;
    if (ms < endMs) return beforeMs + ms - startMs;
    beforeMs += endMs - startMs;
  }
  return null;
};

export const lengthOfParts = (parts: readonly Part[]): number =>
  parts.reduce((sum, { startMs, endMs }) => sum + endMs - startMs, 0);
