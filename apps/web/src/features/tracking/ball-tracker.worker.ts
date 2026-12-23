// Finds the ball in the parts of a video that were played, off the page's own
// thread. The file is read on this device; nothing of it is sent anywhere.

import type { TrackingFiles } from '@/data/tracking-files';
import { type BallFinder, createBallFinder } from './ball-finder';
import { type Flight, linkFlights, type SeenAt } from './ball-path';
import { createFollower, LOOK_BACK } from './follow-ball';
import { movingSpots, type PictureSize, type Pixels } from './moving-spots';
import type { Stretch } from './play-stretches';
import { openPictures } from './video-pictures';

/** What was found in one stretch of the video. */
export type Track = {
  stretch: Stretch;
  flights: Flight[];
  /** Then there's no telling the ball from what stands still. */
  isCameraMoving: boolean;
};

/** Replaces what was asked before. */
export type TrackerRequest = {
  file: Blob;
  trackingFiles: TrackingFiles;
  /** In the order they're wanted. */
  stretches: Stretch[];
};
export type TrackerReply =
  | { kind: 'track'; track: Track; isDone: boolean }
  | { kind: 'failed'; message: string };

/** About 30 pictures a second: a camera's extra ones are skipped. */
const MIN_STEP_MS = 28;
/** Sends what it has this often, in video time. */
const REPLY_EVERY_MS = 500;

/** Takes one stretch's pictures in their order, and keeps where the ball was. */
const createStretchTracker = (
  stretch: Stretch,
  background: Pixels,
  size: PictureSize,
  find: BallFinder
) => {
  const follow = createFollower(size);
  const seen: SeenAt[] = [];
  let recent: { ms: number; pixels: Pixels }[] = [];
  let searches = 0;
  let searchesInVain = 0;
  const pictureAgo = (ago: number) =>
    recent[Math.max(0, recent.length - 1 - ago)]!;
  return {
    add: async (ms: number, pixels: Pixels) => {
      recent = [...recent.slice(-(LOOK_BACK + 3)), { ms, pixels }];
      const found = await follow({
        look: (windows, ago) => {
          const four = [3, 2, 1, 0].map((nth) => pictureAgo(ago + nth).pixels);
          return find(windows, background, four, size);
        },
        moving: () => {
          const spots = movingSpots(
            pixels,
            pictureAgo(2).pixels,
            background,
            size
          );
          searches += 1;
          if (!spots) searchesInVain += 1;
          return spots ?? [];
        },
      });
      // What it found looking back goes before what it sees now.
      for (const { ago, found: places } of found.reverse()) {
        const sightings = places.map(({ x, y, confidence }) => ({
          x: x / size.width,
          y: y / size.width,
          confidence,
        }));
        seen.push({ ms: pictureAgo(ago).ms, sightings });
      }
    },
    result: (): Track => ({
      stretch,
      flights: linkFlights(seen),
      isCameraMoving: searchesInVain > searches / 2,
    }),
  };
};

/** Stretches that follow on from each other are read in one go: starting
 *  anywhere means decoding from the key picture before it. */
const inRuns = (stretches: readonly Stretch[]): Stretch[][] => {
  const runs: Stretch[][] = [];
  for (const stretch of stretches) {
    const run = runs.at(-1);
    if (run && stretch.startMs >= run.at(-1)!.endMs) run.push(stretch);
    else runs.push([stretch]);
  }
  return runs;
};

const reply = (message: TrackerReply) => self.postMessage(message);

let finder: Promise<BallFinder> | null = null;

async function track(
  { file, trackingFiles, stretches }: TrackerRequest,
  isCurrent: () => boolean
) {
  finder ??= createBallFinder(trackingFiles);
  const find = await finder;
  const pictures = await openPictures(file);
  const begin = async (stretch: Stretch) =>
    createStretchTracker(
      stretch,
      await pictures.backgroundAt((stretch.startMs + stretch.endMs) / 2),
      pictures.size,
      find
    );
  try {
    for (const left of inRuns(stretches)) {
      let tracker: Awaited<ReturnType<typeof begin>> | null = null;
      let lastMs = -Infinity;
      let repliedMs = 0;
      const finish = async () => {
        const stretch = left.shift()!;
        tracker ??= await begin(stretch);
        reply({ kind: 'track', track: tracker.result(), isDone: true });
        tracker = null;
      };
      const { startMs } = left[0]!;
      const { endMs } = left.at(-1)!;
      for await (const { ms, readPixels } of pictures.between(startMs, endMs)) {
        if (!isCurrent()) return;
        while (left[0] && ms > left[0].endMs) await finish();
        const [stretch] = left;
        if (!stretch) break;
        if (ms < stretch.startMs || ms - lastMs < MIN_STEP_MS) continue;
        lastMs = ms;
        tracker ??= await begin(stretch);
        await tracker.add(ms, readPixels());
        if (ms - repliedMs >= REPLY_EVERY_MS) {
          repliedMs = ms;
          reply({ kind: 'track', track: tracker.result(), isDone: false });
        }
      }
      while (left.length > 0) await finish();
    }
  } finally {
    pictures.close();
  }
}

let asked = 0;

self.onmessage = ({ data }: MessageEvent<TrackerRequest>) => {
  asked += 1;
  const mine = asked;
  track(data, () => mine === asked).catch((error: unknown) => {
    if (mine !== asked) return;
    finder = null;
    reply({
      kind: 'failed',
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
