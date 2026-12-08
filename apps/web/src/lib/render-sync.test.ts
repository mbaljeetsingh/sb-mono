import { describe, expect, it } from 'vite-plus/test';
import {
  activeAnchor,
  firstPointPerGame,
  isStoredAnchors,
  matchWindow,
  planForWindow,
  replayTimeAt,
  unsyncedGames,
} from './render-sync';

const ev = (type: string, ts: number) => ({ type, ts });

describe('firstPointPerGame', () => {
  it('segments by game.end and fills games without points', () => {
    const log = [
      ev('match.start', 0),
      ev('point', 10),
      ev('point', 20),
      ev('game.end', 21),
      ev('game.end', 22),
      ev('point', 30),
    ];
    expect(firstPointPerGame(log)).toEqual([log[1], null, log[5]]);
  });
});

describe('matchWindow', () => {
  it('uses min/max ts, not log order', () => {
    expect(matchWindow([ev('a', 50), ev('b', 10), ev('c', 30)])).toEqual({
      startMs: 10,
      endMs: 50,
    });
    expect(matchWindow([])).toBeNull();
  });
});

describe('anchors', () => {
  const anchors = {
    0: { videoMs: 5_000, eventTs: 100_000 },
    1: { videoMs: 60_000, eventTs: 400_000 },
  };

  it('picks the latest anchor at or before the playhead', () => {
    expect(activeAnchor(anchors, 70_000)).toBe(anchors[1]);
    expect(activeAnchor(anchors, 10_000)).toBe(anchors[0]);
    expect(activeAnchor(anchors, 1_000)).toBe(anchors[0]);
    expect(activeAnchor({}, 1_000)).toBeNull();
  });

  it('maps video time to event time through the active anchor', () => {
    expect(replayTimeAt(anchors, 7_000)).toBe(102_000);
    expect(replayTimeAt(anchors, 61_000)).toBe(401_000);
    expect(replayTimeAt({}, 1_000)).toBeNull();
  });

  it('lists games with points but no anchor', () => {
    const firsts = [ev('point', 1), null, ev('point', 3)];
    expect(unsyncedGames(firsts, { 0: anchors[0] })).toEqual([3]);
  });

  it('validates the stored shape', () => {
    expect(isStoredAnchors({ 'a.mp4|10': anchors })).toBe(true);
    expect(isStoredAnchors({ 'a.mp4|10': { 0: { videoMs: 'x' } } })).toBe(
      false
    );
    expect(isStoredAnchors({ videoKey: 'a', anchors: {} })).toBe(false);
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

  it('never borrows a later state for an earlier window', () => {
    expect(planForWindow(plan.slice(2), 5, 15)).toEqual([]);
  });
});
