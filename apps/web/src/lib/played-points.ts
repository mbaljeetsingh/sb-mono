// The points of a match, and which of them are highlights, for its video
// (features/video).
//
// Derives each point's window from the event log by replaying the sport's
// reducer up to it, so score context matches the engine exactly — undo trims
// and score.correct resets are whatever the engine says they are, not a
// parallel hand-tracked score that can drift. The log has undone points
// hard-deleted already, so a `point` event here is a point that stood.
//
// Replaying per point is O(n²) in event count, which is fine at match scale
// (~200 events → tens of thousands of cheap reducer iterations, run once per
// log load, never per frame).
//
// What counts as a highlight, with zero video analysis:
//   - match-point  — the point that ends the match (endReason 'normal').
//   - game-point   — the point that wins a game (except the match winner),
//                    or its last one if the players end it at 7–0.
//   - point-saved  — the losing side of a game/match point wins the rally
//                    instead (engine's side-attributed gamePoint/matchPoint).
//   - clutch       — a point played from deuce (engine isDeuce: 20–20 for
//                    BWF-21 etc.). Deuce is mutually exclusive with GP/MP by
//                    construction, so clutch never shadows a save or a winner.
//   - long-rally   — the ordinary points with most shots, once those are
//                    counted in the video (withRallies). Until then, or where
//                    they can't be, the top N by time since the previous point
//                    in the same game: rally length + reset time, so a guess.
// "Funny" is not derivable from the log — manual clips marked at the playhead
// cover it (video-time domain, not event domain).

import {
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  pointLabel,
  unitNoun,
} from '@sb/engine';
import { type AnchorMap, scoredInVideo } from './video-sync';

export type RacquetReducer = (
  events: RacquetEvent[],
  cfg: RacquetConfig
) => RacquetState;

export type HighlightKind =
  | 'match-point'
  | 'game-point'
  | 'point-saved'
  | 'clutch'
  | 'long-rally';

/** Everything a card/band can be: engine-derived kinds plus operator-added. */
export type ClipKind = HighlightKind | 'manual';

/** m:ss for video positions/durations. */
export const formatClockMs = (ms: number): string => {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export type GamePair = { a: number; b: number };

export type PlayedPoint = {
  /** The point's event id — stable across recomputes. */
  id: string;
  /** What makes it a highlight; null for an ordinary point. */
  kind: HighlightKind | null;
  /** 0-based game the point belongs to (same segmentation as snapshot-plan). */
  gameIndex: number;
  /** The point event's ts (epoch ms). */
  eventTs: number;
  /** Event-time window (epoch ms). */
  startTs: number;
  endTs: number;
  scoreBefore: GamePair;
  scoreAfter: GamePair;
  /**
   * The scoreline either side of the rally, already in the format's own
   * language — "20–19", or "30–40" / "40–AD" under tennis and padel scoring.
   *
   * Needed because `scoreBefore`/`scoreAfter` read `state.games`, which under
   * tennis scoring is the SET's game tally: a rally that doesn't finish a game
   * leaves it untouched, so a card built from those numbers claimed "3–3 →
   * 3–3" for most of a match. The rally-scoring string is identical to what
   * the raw pair produced.
   */
  scoreText: { before: string; after: string };
  /** What one entry of `state.games` is here — "game", or "set" under tennis
   *  scoring, where `gameIndex` counts sets. */
  unit: 'game' | 'set';
  /** Who won the point. */
  side: 'A' | 'B';
  /** ms since the previous point in the same game; null for a game's first point. */
  gapMs: number | null;
  /** Its rally can't have taken longer: by the previous point, or by when its
   *  game was started. Knocking up before that isn't a rally. */
  longestMs: number;
  /** About how many its rally had, once counted in the video. */
  shots?: number;
  /** point-saved only: which point the rally erased. 'set' exists only under
   *  tennis scoring, where a game point and a set point are different tiers. */
  saved?: 'game' | 'set' | 'match';
};

export type HighlightClip = PlayedPoint & { kind: HighlightKind };

/** A point placed in the video: its window, and the moment its score shows. */
export type InVideo<P extends PlayedPoint> = P & {
  videoStartMs: number;
  videoScoredMs: number;
  videoEndMs: number;
};
export type VideoPoint = InVideo<PlayedPoint>;
export type VideoHighlightClip = InVideo<HighlightClip>;

export const isHighlight = <P extends PlayedPoint>(
  point: P
): point is P & { kind: HighlightKind } => point.kind !== null;

// Clip-window heuristics. The gap between two points is reset time (retrieve
// the shuttle, towel, serve prep) followed by the rally, so the clip takes the
// gap minus an estimated reset, clamped to something watchable. All values in
// event-time ms; the operator can't trim clips yet, so err on including the
// rally's start over cutting it.
const POST_ROLL_MS = 4_000;
const RESET_ESTIMATE_MS = 8_000;
const MIN_LOOKBACK_MS = 10_000;
const MAX_LOOKBACK_MS = 40_000;
const FIRST_POINT_LOOKBACK_MS = 15_000;
/** Never reach back into the previous rally's footage. */
const AFTER_LAST_MS = 1_000;
/** A gap must be at least this long to qualify as a long rally. */
const LONG_RALLY_MIN_GAP_MS = 25_000;

const DEFAULT_MAX_RALLIES = 3;

/** Marks the longest rallies among the ordinary points. */
const markLongRallies = <P extends PlayedPoint>(
  points: readonly P[],
  lengthOf: (point: P) => number,
  minLength: number,
  max: number
): P[] => {
  const longest = new Set(
    points
      .filter((p) => p.kind === null && lengthOf(p) >= minLength)
      .sort((a, b) => lengthOf(b) - lengthOf(a))
      .slice(0, max)
  );
  return points.map((p) => (longest.has(p) ? { ...p, kind: 'long-rally' } : p));
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** What was won between two states of the match. */
const wonBetween = (
  before: RacquetState,
  after: RacquetState
): 'match-point' | 'game-point' | null => {
  if (!before.matchOver && after.matchOver) return 'match-point';
  const wins = ({ gamesWon }: RacquetState) => gamesWon.a + gamesWon.b;
  return wins(after) > wins(before) ? 'game-point' : null;
};

/** Every point that stood, in the order played, highlights marked. */
export const buildPlayedPoints = (
  events: readonly RacquetEvent[],
  reducer: RacquetReducer,
  config: RacquetConfig,
  opts: { maxRallies?: number } = {}
): PlayedPoint[] => {
  const points: PlayedPoint[] = [];

  let gameIndex = 0;
  let gameStartTs = -Infinity;
  let lastPointTs: number | null = null;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i]!;

    // Same segmentation rule as buildSnapshotPlan: game.end closes the
    // current game; its own moment still belongs to the game just played.
    // It's logged when the next one is started.
    if (ev.type === 'game.end') {
      gameIndex += 1;
      gameStartTs = ev.ts;
      lastPointTs = null;
      continue;
    }
    if (ev.type === 'match.start') gameStartTs = ev.ts;
    if (ev.type !== 'point' && ev.type !== 'game.mercy') continue;

    const prevState = reducer(events.slice(0, i), config);
    // Tapped after the match was won: the engine ignores it.
    if (prevState.matchOver) continue;
    const nextState = reducer(events.slice(0, i + 1), config);
    const won = wonBetween(prevState, nextState);
    const scoreBefore: GamePair = prevState.games[gameIndex] ?? { a: 0, b: 0 };
    if (ev.type === 'game.mercy') {
      // The rally that made it 7–0 won the game, unless that was typed in.
      const last = points.at(-1);
      const isWinner =
        last?.gameIndex === gameIndex &&
        last.scoreAfter.a === scoreBefore.a &&
        last.scoreAfter.b === scoreBefore.b;
      if (won && isWinner) last.kind = won;
      continue;
    }

    const scoreAfter: GamePair = nextState.games[gameIndex] ?? scoreBefore;
    // Under tennis scoring the rally moves `points`, not the set's game tally,
    // so the label has to come off the point tier and through pointLabel.
    const label = (st: RacquetState, pair: GamePair) =>
      config.scoring === 'tennis'
        ? `${pointLabel(st.points, 'A', st.inTiebreak, config)}–${pointLabel(
            st.points,
            'B',
            st.inTiebreak,
            config
          )}`
        : `${pair.a}–${pair.b}`;
    const scoreText = {
      before: label(prevState, scoreBefore),
      after: label(nextState, scoreAfter),
    };
    const unit = unitNoun(config);

    const gapMs = lastPointTs === null ? null : ev.ts - lastPointTs;
    const lookback =
      gapMs === null
        ? FIRST_POINT_LOOKBACK_MS
        : clamp(gapMs - RESET_ESTIMATE_MS, MIN_LOOKBACK_MS, MAX_LOOKBACK_MS);
    const startTs =
      lastPointTs === null
        ? ev.ts - lookback
        : Math.max(ev.ts - lookback, lastPointTs + AFTER_LAST_MS);

    const point: Omit<PlayedPoint, 'kind'> = {
      id: ev.id,
      gameIndex,
      eventTs: ev.ts,
      startTs,
      endTs: ev.ts + POST_ROLL_MS,
      scoreBefore,
      scoreAfter,
      scoreText,
      unit,
      side: ev.side,
      gapMs,
      // Some start the match, or the game, with the first rally under way.
      longestMs: Math.max(
        ev.ts - (lastPointTs ?? gameStartTs),
        FIRST_POINT_LOOKBACK_MS
      ),
    };

    // The loser of this rally, prevState-keyed: if THEY were a point from the
    // game/match and the winner took the rally anyway, that's a save.
    const loser = ev.side === 'A' ? 'b' : 'a';

    // A point that ends the match IS a normal completion: walkover, retirement
    // and default have events of their own and never get here. (endReason can't
    // tell: a match scored to completion carries null.)
    if (won) {
      points.push({ ...point, kind: won });
    } else if (prevState.matchPoint[loser]) {
      points.push({ ...point, kind: 'point-saved', saved: 'match' });
    } else if (prevState.setPoint?.[loser]) {
      points.push({ ...point, kind: 'point-saved', saved: 'set' });
    } else if (prevState.gamePoint[loser]) {
      points.push({ ...point, kind: 'point-saved', saved: 'game' });
    } else if (prevState.isDeuce) {
      points.push({ ...point, kind: 'clutch' });
    } else {
      points.push({ ...point, kind: null });
    }

    lastPointTs = ev.ts;
  }

  return markLongRallies(
    points,
    (p) => p.gapMs ?? 0,
    LONG_RALLY_MIN_GAP_MS,
    opts.maxRallies ?? DEFAULT_MAX_RALLIES
  );
};

/** One game (set) that was played, by its place in the match. */
export type PlayedGame = { index: number; points: PlayedPoint[] };

/** The points by game, in the order played. */
export const playedGames = (points: readonly PlayedPoint[]): PlayedGame[] => {
  const games: PlayedGame[] = [];
  for (const point of points) {
    const game = games.at(-1);
    if (game?.index === point.gameIndex) game.points.push(point);
    else games.push({ index: point.gameIndex, points: [point] });
  }
  return games;
};

/** People stop filming as the last rally ends, a moment before it's scored. */
const EARLY_STOP_MS = 5_000;

/**
 * The points that are in the video, in its order (see `scoredInVideo`), without
 * those played before the camera started or after it stopped.
 */
export const pointsInVideo = <P extends PlayedPoint>(
  points: readonly P[],
  anchors: AnchorMap,
  durationMs: number
): InVideo<P>[] => {
  const inVideo: InVideo<P>[] = [];
  let lastScoredMs = -Infinity;
  for (const [point, videoScoredMs] of scoredInVideo(points, anchors)) {
    const videoStartMs = Math.max(
      0,
      videoScoredMs - (point.eventTs - point.startTs),
      // The last game's point can be this close too, after a short break.
      lastScoredMs + AFTER_LAST_MS
    );
    lastScoredMs = videoScoredMs;
    if (videoScoredMs < 0 || videoScoredMs > durationMs + EARLY_STOP_MS) {
      continue;
    }
    // Scored in a rush once the filming was over: none of it is there.
    if (videoStartMs >= durationMs) continue;
    inVideo.push({
      ...point,
      videoStartMs,
      videoScoredMs,
      videoEndMs: Math.min(
        durationMs,
        videoScoredMs + (point.endTs - point.eventTs)
      ),
    });
  }
  return inVideo;
};

export const LONG_RALLY_MIN_SHOTS = 6;
/** More than by time: a long rally is often counted a shot short. */
const MAX_COUNTED_RALLIES = 5;

/**
 * The same points with their rallies as seen in the video (features/tracking/
 * match-rallies.ts), by the point's id: each plays from its serve until the
 * shuttle is down, not by a guess, and scores then if it's tapped later. The
 * long rallies are those with most shots. Without any, all stays as it was.
 */
export const withRallies = (
  points: readonly VideoPoint[],
  rallies: ReadonlyMap<
    string,
    {
      startMs: number;
      downMs: number;
      endMs: number;
      shots: readonly unknown[] | null;
    }
  >
): VideoPoint[] => {
  if (rallies.size === 0) return [...points];
  const played = points.map((point): VideoPoint => {
    const rally = rallies.get(point.id);
    return {
      ...point,
      kind: point.kind === 'long-rally' ? null : point.kind,
      ...(rally && {
        videoStartMs: rally.startMs,
        videoScoredMs: Math.min(point.videoScoredMs, rally.downMs),
        videoEndMs: rally.endMs,
        shots: rally.shots?.length,
      }),
    };
  });
  return markLongRallies(
    played,
    (point) => point.shots ?? 0,
    LONG_RALLY_MIN_SHOTS,
    MAX_COUNTED_RALLIES
  );
};
