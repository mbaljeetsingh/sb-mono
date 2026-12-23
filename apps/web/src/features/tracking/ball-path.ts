// Where the ball flew (a shuttle, in badminton), from the places the tracking
// model thinks it saw one in a match's video (features/video). Sightings that
// follow on from each other make a flight; a stray one is usually a light, a
// shoe or a line on the court.

/** Where it may be. Both in picture widths, so a distance is the same each way. */
export type Sighting = { x: number; y: number; confidence: number };

/** Everything that looked like it at one moment of the video, surest first. */
export type SeenAt = { ms: number; sightings: Sighting[] };

export type Spot = { ms: number; x: number; y: number };
/** One unbroken piece of its path, in time order. */
export type Flight = Spot[];

// Found by hand on filmed matches at 30 pictures a second (a "frame" here),
// where a picture was 1920 wide.
const FRAME_MS = 1000 / 30;
const WIDTH = 1920;
/** How far from where it was heading it may turn up a frame later. */
const REACH = 45 / WIDTH;
/** The same with one sighting to go by, so no heading yet. */
const FIRST_REACH = 95 / WIDTH;
/** Frames it can go unseen before the flight is over. */
const MAX_UNSEEN = 4;
const MAX_UNSEEN_EARLY = 2;
const MIN_SPOTS = 5;
const MIN_SPAN = 35 / WIDTH;
/** Seen in at least this share of its frames. */
const MIN_SEEN = 0.5;

/** The value at time 0 of the line or parabola that fits best. */
const fitAtZero = (
  times: readonly number[],
  values: readonly number[],
  degree: 1 | 2
): number => {
  const sum = (of: (i: number) => number) =>
    times.reduce((total, _, i) => total + of(i), 0);
  const t = [0, 1, 2, 3, 4].map((power) => sum((i) => times[i]! ** power));
  const v = [0, 1, 2].map((power) =>
    sum((i) => values[i]! * times[i]! ** power)
  );
  const [t0, t1, t2, t3, t4] = t as [number, number, number, number, number];
  const [v0, v1, v2] = v as [number, number, number];
  if (degree === 1) return (v0 * t2 - v1 * t1) / (t0 * t2 - t1 * t1);
  const a = t2 * t4 - t3 * t3;
  const b = t1 * t4 - t2 * t3;
  const c = t1 * t3 - t2 * t2;
  return (
    (v0 * a - t1 * (v1 * t4 - v2 * t3) + t2 * (v1 * t3 - v2 * t2)) /
    (t0 * a - t1 * b + t2 * c)
  );
};

/** Where a flight should be by now, and how far off it can be. */
const expectedAt = (flight: Flight, ms: number) => {
  const last = flight.at(-1)!;
  const unseen = (ms - last.ms) / FRAME_MS;
  if (flight.length === 1) return { ...last, reach: FIRST_REACH };
  if (flight.length === 2) {
    const [first] = flight as [Spot, Spot];
    return { x: 2 * last.x - first.x, y: 2 * last.y - first.y, reach: REACH };
  }
  const recent = flight.slice(-6);
  const times = recent.map((spot) => (spot.ms - ms) / FRAME_MS);
  return {
    x: fitAtZero(
      times,
      recent.map((spot) => spot.x),
      1
    ),
    // It falls: a parabola, once there's enough of it to tell.
    y: fitAtZero(
      times,
      recent.map((spot) => spot.y),
      recent.length >= 5 ? 2 : 1
    ),
    reach: REACH * (0.55 + 0.25 * unseen),
  };
};

const isFlight = (flight: Flight): boolean => {
  const first = flight[0]!;
  const last = flight.at(-1)!;
  const xs = flight.map((spot) => spot.x);
  const ys = flight.map((spot) => spot.y);
  const span = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys)
  );
  const frames = (last.ms - first.ms) / FRAME_MS + 1;
  return (
    flight.length >= MIN_SPOTS &&
    span >= MIN_SPAN &&
    flight.length / frames >= MIN_SEEN
  );
};

/** The flights in the sightings (ascending by time), by when they start. */
export const linkFlights = (seen: readonly SeenAt[]): Flight[] => {
  const over: Flight[] = [];
  let going: Flight[] = [];
  for (const { ms, sightings } of seen) {
    going = going.filter((flight) => {
      const unseen = (ms - flight.at(-1)!.ms) / FRAME_MS;
      const isGoing =
        unseen < (flight.length > 2 ? MAX_UNSEEN : MAX_UNSEEN_EARLY) + 0.5;
      if (!isGoing) over.push(flight);
      return isGoing;
    });
    // The longest flight picks first.
    going.sort((a, b) => b.length - a.length);
    const free = new Set(sightings);
    for (const flight of going) {
      const { x, y, reach } = expectedAt(flight, ms);
      let nearest: Sighting | null = null;
      let distance = reach;
      for (const sighting of free) {
        const away = Math.hypot(sighting.x - x, sighting.y - y);
        if (away < distance) [nearest, distance] = [sighting, away];
      }
      if (!nearest) continue;
      free.delete(nearest);
      flight.push({ ms, x: nearest.x, y: nearest.y });
    }
    for (const { x, y } of free) going.push([{ ms, x, y }]);
  }
  return [...over, ...going]
    .filter(isFlight)
    .sort((a, b) => a[0]!.ms - b[0]!.ms);
};

/**
 * The path as it's drawn at a moment: the last `lengthMs` of every flight it
 * was in, the newest spot last and exactly at `ms` while it's in the air.
 */
export const trailAt = (
  flights: readonly Flight[],
  ms: number,
  lengthMs: number
): Flight[] =>
  flights.flatMap((flight) => {
    if (flight[0]!.ms > ms || flight.at(-1)!.ms < ms - lengthMs) return [];
    const trail = flight.filter(
      (spot) => spot.ms <= ms && spot.ms >= ms - lengthMs
    );
    const next = flight.find((spot) => spot.ms > ms);
    const last = flight.findLast((spot) => spot.ms <= ms)!;
    if (next && last.ms < ms) {
      const share = (ms - last.ms) / (next.ms - last.ms);
      trail.push({
        ms,
        x: last.x + (next.x - last.x) * share,
        y: last.y + (next.y - last.y) * share,
      });
    }
    return trail.length > 0 ? [trail] : [];
  });
