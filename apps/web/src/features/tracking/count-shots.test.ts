import { describe, expect, test } from 'vite-plus/test';
import { countedMatches } from './__golden__/counted-rallies';
import { rallyIn } from './count-shots';

const rallies = countedMatches.flatMap(({ court, rallies }) =>
  rallies.map((rally) => ({ ...rally, court }))
);

describe('rallyIn', () => {
  test('is within a shot of the count by hand, or says nothing', () => {
    const counts = rallies.map(({ counted, flights, court, scoredMs }) => [
      counted,
      rallyIn(flights, court, scoredMs)?.length ?? null,
    ]);
    expect(counts).toEqual([
      [10, 9],
      [4, null],
      [4, 3],
      [3, 3],
      [5, 5],
      [5, 5],
      [6, 6],
      [4, 4],
      [7, 6],
      [5, 4],
      [6, 5],
      [5, 4],
      [6, 6],
      // The sixth was a pass after it landed; one of the six wasn’t seen.
      [6, 5],
    ]);
  });

  test('says when and where each was hit', () => {
    for (const { flights, court, scoredMs } of rallies) {
      const rally = rallyIn(flights, court, scoredMs) ?? [];
      const spots = flights.flat();
      rally.forEach(({ ms, at }, i) => {
        expect(ms).toBeGreaterThan(rally[i - 1]?.ms ?? 0);
        if (!at) return;
        const away = spots.map((spot) =>
          Math.abs(spot.ms - ms) < 600
            ? Math.hypot(spot.x - at.x, spot.y - at.y)
            : Infinity
        );
        expect(Math.min(...away)).toBeLessThan(0.05);
      });
    }
  });

  test('is the same mirrored, or from nearer', () => {
    for (const { flights, court, scoredMs } of rallies) {
      const rally = rallyIn(flights, court, scoredMs);
      const seen = (to: (x: number) => number, size: number) =>
        rallyIn(
          flights.map((flight) =>
            flight.map(({ ms, x, y }) => ({ ms, x: to(x), y: y * size }))
          ),
          {
            middle: to(court.middle),
            reach: court.reach * size,
            low: court.low * size,
          },
          scoredMs
        );
      const times = rally?.map(({ ms }) => Math.round(ms));
      for (const again of [seen((x) => 1 - x, 1), seen((x) => x * 1.5, 1.5)]) {
        expect(again?.map(({ ms }) => Math.round(ms))).toEqual(times);
      }
    }
  });

  test('leaves out a pass once it has landed', () => {
    const { flights, court, scoredMs, playedMs } = rallies.at(-1)!;
    const rally = rallyIn(flights, court, scoredMs)!;
    expect(rally.at(-1)!.ms).toBeLessThan(playedMs[1]);
  });

  test('keeps on after a high shot that’s hardly seen', () => {
    const { flights, court, scoredMs } = rallies[11]!;
    const shots = rallyIn(flights, court, scoredMs)!;
    // The third is out of the picture at once, and 2.5 s later hit back.
    const [hit, back] = [shots[2]!.ms, shots[3]!.ms];
    const later = 2_500 - (back - hit);
    const seen = flights
      .flatMap((flight) => [
        flight.filter(({ ms }) => ms <= hit + 120),
        flight
          .filter(({ ms }) => ms >= back - 200)
          .map((spot) => ({ ...spot, ms: spot.ms + later })),
      ])
      .filter((flight) => flight.length > 0);
    expect(rallyIn(seen, court, scoredMs + later)).toHaveLength(shots.length);
  });

  test('leaves out what was hit after the point was scored', () => {
    const [{ flights, court }] = rallies as [(typeof rallies)[0]];
    expect(rallyIn(flights, court, 36_000)).toBeNull();
  });
});
