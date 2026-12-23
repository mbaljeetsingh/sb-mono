// Snapshot plan for a match's video with the score on it (features/video).
//
// Each entry pairs a moment in the video with the engine-time needed to
// compute the overlay for that moment. Saving walks the plan, writes
// `replayTimeMs` into the reactive state, and rasterizes the overlay — so the
// plan decides which frames the burned-in overlay can ever show.

import { type AnchorMap, scoredInVideo } from './video-sync';

export type PlanEvent = { ts: number; type: string };

export type SnapshotPlanEntry = { videoTimeSec: number; replayTimeMs: number };

/** A game's last score stays up this long, even if the break was cut out. */
const LAST_SCORE_MS = 4_000;

/** Of a point that's in the video. */
type Scored = { ms: number; eventTs: number };

/**
 * When something logged between two points of the video shows in it. Both of
 * them tell, and they agree unless the camera was off for a while in between.
 * Then the earlier one is right or too early, which is better than the last
 * game's score over the next one's first rally.
 */
const timeBetween = (
  eventTs: number,
  before: Scored | null,
  after: Scored | null
): number => {
  const from = before?.ms ?? -Infinity;
  const to = after?.ms ?? Infinity;
  const byBefore = before ? from + (eventTs - before.eventTs) : Infinity;
  const byAfter = after ? to - (after.eventTs - eventTs) : Infinity;
  const lastScoreEnd = Math.min(from + LAST_SCORE_MS, (from + to) / 2);
  const ms = Math.max(
    Math.min(byBefore, lastScoreEnd),
    Math.min(byBefore, byAfter)
  );
  return Math.min(Math.max(ms, from), to);
};

/**
 * Build the plan, in the video's order.
 *
 * Every event gets a frame, not just points. Penalty cards, timeouts,
 * suspensions, team renames and score corrections all change what the theme
 * draws; sampling only at rally ends made them surface a whole rally late — or
 * never, when they were the last thing to happen (a score correction after the
 * final point, or a walkover / retirement ending, neither of which produces a
 * point to hang a frame on). Points that weren't filmed count too: the score
 * has caught up by the next one that was.
 *
 * Events belonging to a game with no anchor are skipped — at least one game
 * must be lined up before anything can be drawn. (The overlay freezes across
 * the footage of the others.) A `game.end` before a lined-up game still counts,
 * so a video that starts with game 2 opens at 0–0, not at its first point; and
 * so does all that happens in a game without a point, like retiring from it.
 *
 * KNOWN CONSTRAINT — games are segmented by `game.end` events only, here and
 * in `buildPlayedPoints`. A `score.correct` that CHANGES the number of games
 * would desynchronize both: its fabricated games emit no game.end, so their
 * events stay pinned to the previous game's anchor. This is unreachable from
 * the app today — ScoreCorrectSheet edits existing games and can't add or
 * remove one (and "reset current game" keeps the count) — so it can only arise
 * from hand-written events. If the sheet ever grows an "add game" affordance,
 * segmentation must switch from counting game.end to deriving each event's
 * game index from an engine replay.
 */
export const buildSnapshotPlan = (
  events: readonly PlanEvent[],
  anchors: AnchorMap
): SnapshotPlanEntry[] => {
  let gameIndex = 0;
  const logged = events.map(({ ts, type }) => {
    const event = { eventTs: ts, type, gameIndex };
    if (type === 'game.end') gameIndex += 1;
    return event;
  });
  const points = logged.filter(({ type }) => type === 'point');
  const pointGames = new Set(points.map((point) => point.gameIndex));
  const scored = scoredInVideo(points, anchors);
  if (scored.size === 0) return [];
  // By where they are in the log.
  const inVideo = logged.flatMap((event, at) => {
    const ms = scored.get(event);
    return ms === undefined ? [] : [{ at, ms, eventTs: event.eventTs }];
  });

  const plan: SnapshotPlanEntry[] = [];
  for (const [at, event] of logged.entries()) {
    const before = inVideo.findLast((point) => point.at < at) ?? null;
    const after = inVideo.find((point) => point.at > at) ?? null;
    const isTimed =
      Boolean(anchors[event.gameIndex]) ||
      (event.type === 'game.end' && after !== null) ||
      !pointGames.has(event.gameIndex);
    const last = plan.at(-1);
    // Logged by a second device whose clock is behind: it's in already.
    const isShown = last !== undefined && event.eventTs <= last.replayTimeMs;
    if (!isTimed || isShown) continue;

    const ms = scored.get(event) ?? timeBetween(event.eventTs, before, after);
    // What came before the camera shows from the start: the opening 0–0, or
    // the score so far.
    const videoTimeSec = Math.max(0, last?.videoTimeSec ?? 0, ms / 1000);
    // Two at one moment would rasterize twice: the later has it all.
    if (last?.videoTimeSec === videoTimeSec) last.replayTimeMs = event.eventTs;
    else plan.push({ videoTimeSec, replayTimeMs: event.eventTs });
  }
  return plan;
};

/** The plan with a point's score on once its rally is over in the video: it can
 *  be tapped long after that, when its clip has ended. */
export const scoredInTime = (
  plan: readonly SnapshotPlanEntry[],
  points: readonly { eventTs: number; videoScoredMs: number }[]
): SnapshotPlanEntry[] => {
  const scoredMs = new Map(points.map((p) => [p.eventTs, p.videoScoredMs]));
  return plan.map((entry, i) => {
    const sec = (scoredMs.get(entry.replayTimeMs) ?? Infinity) / 1000;
    const notBefore = plan[i - 1]?.videoTimeSec ?? 0;
    const videoTimeSec = Math.min(entry.videoTimeSec, Math.max(sec, notBefore));
    return { ...entry, videoTimeSec };
  });
};

/** What shows at a moment of the video: the latest entry by then or, before
 *  them all, the first, so the warm-up has the opening score. The player and
 *  a saved video both go by this, so they always agree. */
export const entryAt = <T extends { videoTimeSec: number }>(
  entries: readonly T[],
  sec: number
): T | undefined =>
  entries.findLast((e) => e.videoTimeSec <= sec) ?? entries[0];

/** The overlay states a stretch of the video shows: the one on at its start,
 *  as the player has it, and every change inside it. */
export const planForWindow = (
  plan: readonly SnapshotPlanEntry[],
  startSec: number,
  endSec: number
): SnapshotPlanEntry[] => {
  const opening = entryAt(plan, startSec);
  return plan.filter(
    (p) =>
      p === opening || (p.videoTimeSec > startSec && p.videoTimeSec <= endSec)
  );
};
