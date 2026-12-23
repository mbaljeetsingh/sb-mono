import { describe, expect, test } from 'vite-plus/test';
import { linkFlights, type SeenAt, trailAt } from './ball-path';

const FRAME_MS = 1000 / 30;

/** A lob: across at a steady pace, up and then down. */
const lob = (frame: number) => ({
  x: 0.2 + frame * 0.01,
  y: 0.3 - frame * 0.012 + frame * frame * 0.0004,
});
const seen = (
  frames: number,
  at: (frame: number) => { x: number; y: number }[]
): SeenAt[] =>
  Array.from({ length: frames }, (_, frame) => ({
    ms: frame * FRAME_MS,
    sightings: at(frame).map((spot) => ({ ...spot, confidence: 0.8 })),
  }));

describe('linkFlights', () => {
  test('one flight, without the strays beside it', () => {
    const flights = linkFlights(
      seen(30, (frame) => [
        lob(frame),
        // A light that is always there, and a flicker somewhere else.
        { x: 0.8, y: 0.1 },
        ...(frame % 7 === 0 ? [{ x: 0.5, y: 0.05 * (frame % 9) }] : []),
      ])
    );
    expect(flights).toHaveLength(1);
    expect(flights[0]).toHaveLength(30);
    expect(flights[0]!.at(-1)).toMatchObject(lob(29));
  });

  test('goes on through a few frames where it was not seen', () => {
    const flights = linkFlights(
      seen(30, (frame) => (frame > 11 && frame < 15 ? [] : [lob(frame)]))
    );
    expect(flights).toHaveLength(1);
    expect(flights[0]).toHaveLength(27);
  });

  test('is over once it was not seen for longer', () => {
    const flights = linkFlights(
      seen(40, (frame) => (frame > 11 && frame < 21 ? [] : [lob(frame)]))
    );
    expect(flights.map((flight) => flight.length)).toEqual([12, 19]);
  });

  test('nothing in a few sightings, or in ones that stay put', () => {
    expect(linkFlights(seen(4, (frame) => [lob(frame)]))).toEqual([]);
    expect(linkFlights(seen(40, () => [{ x: 0.5, y: 0.5 }]))).toEqual([]);
  });
});

describe('trailAt', () => {
  const flights = linkFlights(seen(30, (frame) => [lob(frame)]));

  test('ends where it is, between two frames too', () => {
    const [trail] = trailAt(flights, 10.5 * FRAME_MS, 5 * FRAME_MS);
    expect(trail).toHaveLength(6);
    expect(trail!.at(-1)!.x).toBeCloseTo((lob(10).x + lob(11).x) / 2);
  });

  test('fades out after the flight, and there is none before it', () => {
    const end = 29 * FRAME_MS;
    expect(trailAt(flights, end + 2 * FRAME_MS, 5 * FRAME_MS)[0]).toHaveLength(
      4
    );
    expect(trailAt(flights, end + 6 * FRAME_MS, 5 * FRAME_MS)).toEqual([]);
    expect(trailAt(flights, -1, 500)).toEqual([]);
  });
});
