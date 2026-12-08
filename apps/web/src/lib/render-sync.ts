// Video ↔ event-log sync for the post-game render (/m/$id/render). One anchor
// per game maps "this video moment" to "this point's ts", because a recording
// assembled from per-game files (breaks trimmed) can't share one offset.
// Games are segmented by `game.end`, the same rule as snapshot-plan.ts.

import type { Anchor, SnapshotPlanEntry } from './snapshot-plan';

export type AnchorMap = Record<number, Anchor>;
/** `sb:render-anchors:{matchId}`: anchors per file fingerprint (name|size). */
export type StoredAnchors = Record<string, AnchorMap>;

type LogEvent = { ts: number; type: string };

export const fileFingerprint = (file: File): string =>
  `${file.name}|${file.size}`;

const isAnchor = (value: unknown): value is Anchor =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Anchor).videoMs === 'number' &&
  typeof (value as Anchor).eventTs === 'number';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isStoredAnchors = (value: unknown): value is StoredAnchors =>
  isRecord(value) &&
  Object.values(value).every(
    (map) => isRecord(map) && Object.values(map).every(isAnchor)
  );

/** The first point of each game — the moment the operator syncs against. A
 *  game with no point yet is `null`. */
export const firstPointPerGame = <E extends LogEvent>(
  events: readonly E[]
): (E | null)[] => {
  const firsts: (E | null)[] = [];
  let game = 0;
  for (const ev of events) {
    if (ev.type === 'game.end') game += 1;
    else if (ev.type === 'point' && firsts[game] === undefined) {
      for (let i = firsts.length; i < game; i++) firsts[i] = null;
      firsts[game] = ev;
    }
  }
  return firsts;
};

/** Event-time bounds by min/max, not first/last: ids are ULIDs and a skewed
 *  device clock can make id order disagree with ts order. */
export const matchWindow = (
  events: readonly LogEvent[]
): { startMs: number; endMs: number } | null => {
  if (events.length === 0) return null;
  const times = events.map((ev) => ev.ts);
  return { startMs: Math.min(...times), endMs: Math.max(...times) };
};

/** The latest anchor at or before the playhead; before every anchor, the
 *  earliest one, so scrubbing back through the file still moves the score. */
export const activeAnchor = (
  anchors: AnchorMap,
  videoMs: number
): Anchor | null => {
  const sorted = Object.values(anchors).sort((x, y) => x.videoMs - y.videoMs);
  return sorted.filter((a) => a.videoMs <= videoMs).at(-1) ?? sorted[0] ?? null;
};

/** Event time shown at a video position, or null before any sync. */
export const replayTimeAt = (
  anchors: AnchorMap,
  videoMs: number
): number | null => {
  const anchor = activeAnchor(anchors, videoMs);
  return anchor ? anchor.eventTs + (videoMs - anchor.videoMs) : null;
};

/** 1-based numbers of games that have points but no anchor. */
export const unsyncedGames = (
  firstPoints: readonly (LogEvent | null)[],
  anchors: AnchorMap
): number[] =>
  firstPoints.flatMap((ev, i) => (ev && !anchors[i] ? [i + 1] : []));

/**
 * The overlay states a clip can show: the one already active at its start,
 * plus every change inside it. No fallback to the plan's first entry when
 * nothing precedes the window — that can belong to a later game's footage,
 * and a future scoreline over earlier footage is worse than refusing.
 */
export const planForWindow = (
  plan: readonly SnapshotPlanEntry[],
  startSec: number,
  endSec: number
): SnapshotPlanEntry[] => {
  const opening = plan.filter((p) => p.videoTimeSec <= startSec).at(-1);
  const inside = plan.filter(
    (p) => p.videoTimeSec > startSec && p.videoTimeSec <= endSec
  );
  return opening ? [opening, ...inside] : inside;
};
