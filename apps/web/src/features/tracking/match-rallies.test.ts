import { describe, expect, it } from 'vite-plus/test';
import type { VideoPoint } from '@/lib/played-points';
import { countedMatches } from './__golden__/counted-rallies';
import type { Track } from './ball-tracker.worker';
import { rallyIn } from './count-shots';
import { courtInView } from './court-in-view';
import { matchRallies } from './match-rallies';
import { pointStretches } from './play-stretches';

const DURATION_MS = 700_000;

/** By the taps it could have been played within 20 s before. */
const pointAt = (id: string, videoScoredMs: number) =>
  ({
    id,
    videoStartMs: videoScoredMs - 20_000,
    videoScoredMs,
    videoEndMs: videoScoredMs + 4_000,
    longestMs: Infinity,
  }) as VideoPoint;

const matches = countedMatches.map(({ rallies }) => {
  const points = rallies.map(({ scoredMs }, i) => pointAt(`p${i}`, scoredMs));
  const tracks: Track[] = pointStretches(points, DURATION_MS).map(
    ({ stretch }, i) => ({
      stretch,
      flights: rallies[i]!.flights,
      isCameraMoving: false,
    })
  );
  return { rallies, points, tracks };
});
const [{ rallies, points, tracks }] = matches as [(typeof matches)[number]];

describe('matchRallies', () => {
  it('gives a point the shots of the rally that made it', () => {
    const court = courtInView(rallies.flatMap(({ flights }) => flights))!;
    const found = matchRallies(points, tracks, DURATION_MS);
    expect(points.map(({ id }) => found.get(id)?.shots)).toEqual(
      rallies.map(({ flights, scoredMs }) => rallyIn(flights, court, scoredMs))
    );
  });

  it('plays each rally from its serve until it lands, and not much more', () => {
    let waitMs = 0;
    for (const match of matches) {
      const found = matchRallies(match.points, match.tracks, DURATION_MS);
      match.rallies.forEach(({ playedMs: [servedMs, landedMs] }, i) => {
        const { startMs, endMs } = found.get(`p${i}`)!;
        expect(startMs).toBeLessThan(servedMs);
        expect(endMs).toBeGreaterThan(landedMs);
        waitMs += servedMs - startMs + endMs - landedMs;
      });
    }
    expect(waitMs / 14).toBeLessThan(6_000);
  });

  it('has the score change once it lands, and stay on for a moment', () => {
    for (const match of matches) {
      const found = matchRallies(match.points, match.tracks, DURATION_MS);
      match.rallies.forEach(({ playedMs: [, landedMs], scoredMs }, i) => {
        const { downMs, endMs } = found.get(`p${i}`)!;
        expect(downMs).toBeGreaterThan(landedMs - 500);
        const shownMs = Math.min(downMs, scoredMs);
        expect(endMs).toBeGreaterThanOrEqual(shownMs + 1_500);
      });
    }
  });

  it('tells the passes from the rally', () => {
    // Tapped 9 s after its last shot.
    const { points, tracks } = matches[1]!;
    const { passes, shots } = matchRallies(points, tracks, DURATION_MS).get(
      'p0'
    )!;
    const flight = (ms: number) => [{ ms, x: 0.5, y: 0.2 }];
    const before = flight(shots![0]!.ms - 2_000);
    const after = flight(shots!.at(-1)!.ms + 2_500);
    const [first, ...others] = tracks as [Track, ...Track[]];
    const more = [
      { ...first, flights: [before, ...first.flights, after] },
      ...others,
    ];
    const rally = matchRallies(points, more, DURATION_MS).get('p0')!;
    expect(rally.shots).toHaveLength(shots!.length);
    expect(rally.passes).toEqual([before, ...passes, after]);
  });

  it('plays on for what flies again before the tap', () => {
    // Tapped 8 s after it landed.
    const { points, tracks, rallies } = matches[1]!;
    const [first, ...others] = tracks as [Track, ...Track[]];
    const againMs = rallies[0]!.playedMs[1] + 5_000;
    const again = [0, 500, 1_000].map((ms) => ({
      ms: againMs + ms,
      x: 0.5,
      y: 0.2,
    }));
    const more = [{ ...first, flights: [...first.flights, again] }, ...others];
    const { downMs, endMs } = matchRallies(points, more, DURATION_MS).get(
      'p0'
    )!;
    expect(againMs + 1_000).toBeLessThan(rallies[0]!.scoredMs);
    expect(downMs).toBeGreaterThanOrEqual(againMs + 1_000);
    expect(endMs).toBeGreaterThan(downMs);
  });

  describe('when a part of a rally wasn’t seen', () => {
    const [{ playedMs, scoredMs }] = rallies as [(typeof rallies)[number]];
    const [servedMs, landedMs] = playedMs;
    const [first, ...others] = tracks as [Track, ...Track[]];
    const withoutPart = (fromMs: number, toMs: number) => {
      const flights = first.flights.filter(
        ([spot]) => spot!.ms < fromMs || spot!.ms > toMs
      );
      const hidden = [{ ...first, flights }, ...others];
      return matchRallies(points, hidden, DURATION_MS).get('p0')!;
    };

    it('still finds the serve', () => {
      const rally = withoutPart(servedMs + 1_500, servedMs + 4_500);
      expect(rally.shots![0]!.ms).toBeGreaterThan(servedMs + 4_500);
      expect(rally.startMs).toBeLessThan(servedMs);
    });

    it('still finds where it lands', () => {
      const rally = withoutPart(landedMs - 4_500, landedMs - 1_500);
      expect(rally.shots!.at(-1)!.ms).toBeLessThan(landedMs - 4_500);
      expect(rally.endMs).toBeGreaterThan(landedMs);
      expect(rally.downMs).toBeLessThan(scoredMs);
    });
  });

  it('tells two rallies tracked in one go apart', () => {
    // As before the point between them was lined up.
    const [first, second, ...others] = tracks as [Track, Track, ...Track[]];
    const both = {
      ...second,
      stretch: { startMs: first.stretch.startMs, endMs: second.stretch.endMs },
      flights: [...first.flights, ...second.flights],
    };
    const own = matchRallies(points, tracks, DURATION_MS);
    expect(matchRallies(points, [both, ...others], DURATION_MS)).toEqual(own);
  });

  it('gives a second tap on the same rally none', () => {
    const [first, ...others] = points as [VideoPoint, ...VideoPoint[]];
    const again = pointAt('again', first.videoScoredMs + 1_000);
    const found = matchRallies([first, again, ...others], tracks, DURATION_MS);
    expect(found.has(first.id)).toBe(true);
    expect(found.has(again.id)).toBe(false);
  });

  it('counts nothing filmed with a moving camera', () => {
    const moved = tracks.map((track) => ({ ...track, isCameraMoving: true }));
    expect(matchRallies(points, moved, DURATION_MS).size).toBe(0);
  });
});
