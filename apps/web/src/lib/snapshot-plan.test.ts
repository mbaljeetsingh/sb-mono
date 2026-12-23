// Saving a video rasterizes the overlay once per plan entry, so anything the
// plan skips can never appear in the burned-in video.
//
// It used to only plan for `point` and `match.start`. Every other state change
// — penalty cards, timeouts, suspensions, score corrections, walkover /
// retirement endings — surfaced a whole rally late, or never at all when it
// was the last thing to happen in the match.

import { getPreset, type RacquetEvent } from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import { buildPlayedPoints, pointsInVideo } from './played-points';
import {
  buildSnapshotPlan,
  entryAt,
  planForWindow,
  scoredInTime,
} from './snapshot-plan';
import type { Anchor, AnchorMap } from './video-sync';

const T0 = 1_700_000_000_000;
// Game 0 anchored: the first point (T0 + 10s of events) sits at 30s of video.
const anchored: Record<number, Anchor> = {
  0: { videoMs: 30_000, eventTs: T0 + 10_000 },
};

const at = (secondsIntoEvents: number, type: string) => ({
  ts: T0 + secondsIntoEvents * 1000,
  type,
});

/** Which event timestamps got their own frame. */
const framedAt = (plan: { replayTimeMs: number }[]) =>
  plan.map((p) => (p.replayTimeMs - T0) / 1000);

describe('buildSnapshotPlan', () => {
  it('gives a penalty card its own frame instead of waiting for the next point', () => {
    const events = [
      at(0, 'match.start'),
      at(10, 'point'),
      at(20, 'penalty'),
      at(40, 'point'),
    ];
    const plan = buildSnapshotPlan(events, anchored);
    expect(framedAt(plan)).toContain(20);
    // The card lands at 40s of video (20s after the anchored point at 30s),
    // not deferred to the next rally at 60s.
    expect(plan.find((p) => p.replayTimeMs === T0 + 20_000)?.videoTimeSec).toBe(
      40
    );
  });

  it('frames a score correction that is the last event of the match', () => {
    // Previously unreachable: no point follows, so no frame was ever taken and
    // the render kept showing the uncorrected score to the end.
    const events = [
      at(0, 'match.start'),
      at(10, 'point'),
      at(30, 'point'),
      at(35, 'score.correct'),
    ];
    expect(framedAt(buildSnapshotPlan(events, anchored))).toContain(35);
  });

  it('frames a retirement ending, which produces no point', () => {
    const events = [
      at(0, 'match.start'),
      at(10, 'point'),
      at(25, 'retirement'),
    ];
    expect(framedAt(buildSnapshotPlan(events, anchored))).toContain(25);
  });

  it('frames timeouts on both edges', () => {
    const events = [
      at(0, 'match.start'),
      at(10, 'point'),
      at(15, 'timeout.start'),
      at(22, 'timeout.end'),
      at(40, 'point'),
    ];
    const framed = framedAt(buildSnapshotPlan(events, anchored));
    expect(framed).toContain(15);
    expect(framed).toContain(22);
  });

  it('clamps pre-anchor events to the start of the video', () => {
    // match.start fires 10s before the anchored first point, which sits at 30s
    // of video — so it maps to 20s, still positive. Push the anchor earlier and
    // it would go negative; the plan must clamp rather than emit a negative.
    const early: Record<number, Anchor> = {
      0: { videoMs: 2_000, eventTs: T0 + 10_000 },
    };
    const plan = buildSnapshotPlan(
      [at(0, 'match.start'), at(10, 'point')],
      early
    );
    expect(plan.every((p) => p.videoTimeSec >= 0)).toBe(true);
    expect(plan[0]?.videoTimeSec).toBe(0);
  });

  it('collapses events sharing a video moment, keeping the latest state', () => {
    // A card issued in the same millisecond as a point would otherwise
    // rasterize the same overlay twice.
    const events = [at(10, 'point'), at(10, 'penalty')];
    const plan = buildSnapshotPlan(events, anchored);
    expect(plan).toHaveLength(1);
    // The surviving entry replays up to the card, not just the point.
    expect(plan[0]?.replayTimeMs).toBe(T0 + 10_000);
  });

  it('anchors each game separately and keeps game.end with the game it closed', () => {
    const twoGames: Record<number, Anchor> = {
      0: { videoMs: 30_000, eventTs: T0 + 10_000 },
      1: { videoMs: 300_000, eventTs: T0 + 200_000 },
    };
    const events = [
      at(10, 'point'), // game 0 → anchored at 30s
      at(60, 'game.end'), // still game 0 → 80s
      at(200, 'point'), // game 1 → 300s
    ];
    const plan = buildSnapshotPlan(events, twoGames);
    expect(plan.map((p) => p.videoTimeSec)).toEqual([30, 80, 300]);
  });

  it('skips events in games that have no anchor', () => {
    const events = [
      at(10, 'point'), // game 0, anchored
      at(60, 'game.end'),
      at(200, 'point'), // game 1, no anchor → skipped
    ];
    const plan = buildSnapshotPlan(events, anchored);
    expect(plan.map((p) => p.videoTimeSec)).toEqual([30, 80]);
  });

  it('opens a video of the second game at 0–0, not at its first point', () => {
    const events = [
      at(0, 'match.start'),
      at(10, 'point'), // game 0, not in this video
      at(60, 'game.end'),
      at(200, 'point'),
    ];
    const plan = buildSnapshotPlan(events, {
      1: { videoMs: 90_000, eventTs: T0 + 200_000 },
    });
    expect(framedAt(plan)).toEqual([60, 200]);
    expect(plan.map((p) => p.videoTimeSec)).toEqual([0, 90]);
  });

  it('returns nothing when no game is lined up', () => {
    expect(buildSnapshotPlan([at(10, 'point')], {})).toEqual([]);
  });

  // entryAt takes the last entry by a moment, so both times have to ascend.
  // Event order alone doesn't give that across a break that was cut out: the
  // two games around it don't agree on when something in between happened.
  describe('across a cut-out break', () => {
    const twoGames: Record<number, Anchor> = {
      0: { videoMs: 30_000, eventTs: T0 + 10_000 },
      // Game 2 starts 55s after game 1's last point on tape, but 190s later by
      // the clock.
      1: { videoMs: 85_000, eventTs: T0 + 200_000 },
    };
    const placed = (...between: ReturnType<typeof at>[]) =>
      buildSnapshotPlan(
        [at(10, 'point'), ...between, at(200, 'point')],
        twoGames
      ).map(({ videoTimeSec, replayTimeMs }) => [
        videoTimeSec,
        (replayTimeMs - T0) / 1000,
      ]);

    it('counts back from the next point what was tapped after the cut', () => {
      expect(placed(at(170, 'game.end'))).toEqual([
        [30, 10],
        [55, 170],
        [85, 200],
      ]);
    });

    it('leaves the last score up for a moment when it was tapped before', () => {
      // Both land in the footage left out, or in game 1's: never before it.
      expect(placed(at(60, 'game.end'), at(70, 'score.correct'))).toEqual([
        [30, 10],
        [34, 70],
        [85, 200],
      ]);
    });

    it('has the new game’s 0–0 before its first point, however tight', () => {
      const plan = buildSnapshotPlan(
        [at(10, 'point'), at(100, 'game.end'), at(200, 'point')],
        { ...twoGames, 1: { videoMs: 33_000, eventTs: T0 + 200_000 } }
      );
      expect(plan.map((p) => p.videoTimeSec)).toEqual([30, 31.5, 33]);
    });
  });

  it('shows a retirement right after the last game was started', () => {
    const events = [
      at(10, 'point'),
      at(60, 'game.end'),
      at(75, 'retirement'), // game 1 has no point to line up by
    ];
    const plan = buildSnapshotPlan(events, anchored);
    expect(plan.map((p) => p.videoTimeSec)).toEqual([30, 80, 95]);
  });

  it('never goes back to an earlier score', () => {
    // A second device scored the last point, its clock 15s behind.
    const events = [at(10, 'point'), at(30, 'point'), at(15, 'point')];
    const plan = buildSnapshotPlan(events, anchored);
    expect(framedAt(plan)).toEqual([10, 30]);
  });
});

// The score on the video against the match as it was played: the engine's at
// the same moment.
describe('the score shown', () => {
  const { reducer, config } = getPreset('table-tennis');

  /** Three games, a point every 10s, and 2 minutes between games. */
  const events: RacquetEvent[] = [];
  let clock = 0;
  const log = (after: number, event: Record<string, unknown>) => {
    clock += after;
    events.push({
      id: String(events.length).padStart(4, '0'),
      ts: T0 + clock * 1000,
      ...event,
    } as RacquetEvent);
  };
  log(0, { type: 'match.start', serverSide: 'A', serverCourt: 'right' });
  for (const [nth, sides] of ['ABAAB', 'BBABA', 'AAABB'].entries()) {
    if (nth > 0) log(60, { type: 'game.end' });
    log(nth > 0 ? 60 : 15, { type: 'point', side: sides[0] });
    for (const side of sides.slice(1)) log(10, { type: 'point', side });
  }
  // Points at 15–55s, 175–215s and 335–375s; games 2 and 3 start at 115 and
  // 275s.
  const points = buildPlayedPoints(events, reducer, config);

  const gamesAt = (sec: number) =>
    reducer(
      events.filter((event, i) => i === 0 || event.ts <= T0 + sec * 1000),
      config
    ).games;

  /** The parts of the match that were filmed, in seconds, one after another. */
  const film = (...parts: [from: number, to: number][]) => {
    /** Null while the camera was off. */
    const videoSec = (sec: number): number | null => {
      let before = 0;
      for (const [from, to] of parts) {
        if (sec >= from && sec < to) return before + sec - from;
        before += to - from;
      }
      return null;
    };
    // Lined up by the first point of each game that was filmed.
    const anchors: AnchorMap = Object.fromEntries(
      [0, 1, 2].flatMap((game) => {
        const seen = points.find(
          ({ gameIndex, eventTs }) =>
            gameIndex === game && videoSec((eventTs - T0) / 1000) !== null
        );
        if (!seen) return [];
        const sec = videoSec((seen.eventTs - T0) / 1000)!;
        return [[game, { videoMs: sec * 1000, eventTs: seen.eventTs }]];
      })
    );
    const plan = buildSnapshotPlan(events, anchors);
    const shownAt = (sec: number) =>
      gamesAt((entryAt(plan, sec)!.replayTimeMs - T0) / 1000);
    return { videoSec, anchors, plan, shownAt };
  };

  const FILMED: Record<string, [number, number][]> = {
    'all in one go': [[0, 400]],
    'a break cut before the next game was started': [
      [0, 60],
      [130, 220],
      [300, 400],
    ],
    'a break cut after it was started': [
      [0, 130],
      [165, 285],
      [325, 400],
    ],
    'the first points of game 2 missed': [
      [0, 60],
      [188, 400],
    ],
    'the last points of game 1 missed': [
      [0, 38],
      [170, 400],
    ],
    'the middle game missed': [
      [0, 65],
      [300, 400],
    ],
    'only from game 2 on': [[150, 400]],
  };

  it.each(Object.entries(FILMED))('is the match’s own: %s', (_, parts) => {
    const { videoSec, anchors, plan, shownAt } = film(...parts);
    const inVideo = pointsInVideo(points, anchors, 3_600_000);
    const filmed = points.filter(
      ({ eventTs }) => videoSec((eventTs - T0) / 1000) !== null
    );
    expect(inVideo.map(({ id }) => id)).toEqual(filmed.map(({ id }) => id));

    // At every second from the first of a game's points to its last.
    for (const game of [0, 1, 2]) {
      const seen = filmed.filter(({ gameIndex }) => gameIndex === game);
      if (seen.length === 0) continue;
      const from = (seen[0]!.eventTs - T0) / 1000 - 1;
      const to = (seen.at(-1)!.eventTs - T0) / 1000 + 1;
      for (let sec = from; sec <= to; sec++) {
        expect(shownAt(videoSec(sec)!)).toEqual(gamesAt(sec));
      }
    }
    const times = plan.map(({ videoTimeSec }) => videoTimeSec);
    const states = plan.map(({ replayTimeMs }) => replayTimeMs);
    expect(times).toEqual([...new Set(times)].sort((x, y) => x - y));
    expect(states).toEqual([...new Set(states)].sort((x, y) => x - y));
  });
});

describe('scoredInTime', () => {
  const plan = buildSnapshotPlan(
    [at(0, 'match.start'), at(10, 'point'), at(24, 'timeout'), at(25, 'point')],
    anchored
  ); // 20 s, 30 s, 44 s and 45 s of video
  const scored = (videoScoredSec: number) =>
    scoredInTime(plan, [
      { eventTs: T0 + 25_000, videoScoredMs: videoScoredSec * 1000 },
    ]).map((entry) => entry.videoTimeSec);

  it('has a point’s score on by when its rally was over', () => {
    expect(scored(44.5)).toEqual([20, 30, 44, 44.5]);
    expect(framedAt(plan)).toEqual([0, 10, 24, 25]);
  });

  it('never has it on later than it was tapped', () => {
    expect(scored(50)).toEqual([20, 30, 44, 45]);
  });

  it('keeps what was logged in its order', () => {
    expect(scored(35)).toEqual([20, 30, 44, 44]);
  });
});

describe('entryAt', () => {
  const plan = buildSnapshotPlan(
    [at(0, 'match.start'), at(10, 'point'), at(25, 'point')],
    anchored
  ); // 20s, 30s and 45s of video

  it('keeps a score until the next one', () => {
    expect(entryAt(plan, 30)).toBe(plan[1]);
    expect(entryAt(plan, 44.9)).toBe(plan[1]);
    expect(entryAt(plan, 1_000)).toBe(plan[2]);
  });

  it('shows the opening score before the match', () => {
    expect(entryAt(plan, 5)).toBe(plan[0]);
    expect(entryAt([], 5)).toBeUndefined();
  });
});

describe('planForWindow', () => {
  const plan = [0, 10, 20, 30].map((t) => ({
    videoTimeSec: t,
    replayTimeMs: t * 1000,
  }));

  it('keeps the state active at the in-point plus changes inside', () => {
    expect(planForWindow(plan, 15, 25).map((p) => p.videoTimeSec)).toEqual([
      10, 20,
    ]);
  });

  it('has the opening score before the first change, as the player does', () => {
    expect(
      planForWindow(plan.slice(2), 5, 15).map((p) => p.videoTimeSec)
    ).toEqual([20]);
    expect(planForWindow([], 5, 15)).toEqual([]);
  });
});
