// A video's pictures as pixels, at the size the tracking model works at.

import {
  BlobSource,
  EncodedPacketSink,
  Input,
  MP4,
  QTFF,
  type VideoSample,
  VideoSampleSink,
} from 'mediabunny';
import { backgroundOf, type PictureSize, type Pixels } from './moving-spots';

/** The longer side: a shuttle on a phone's video is about as big then as in
 *  the ones the model learned from. */
const LONG_SIDE = 768;
/** Pictures for the still background, and how far apart. */
const BACKGROUND_PICTURES = 15;
const BACKGROUND_STEP_SEC = 4;
/** Fewer than this around a moment, and the whole video is used. */
const MIN_BACKGROUND_PICTURES = 5;

const canvasOf = (width: number, height: number) => {
  const context = new OffscreenCanvas(width, height).getContext('2d', {
    // On the graphics chip: in memory, Chrome takes five times as long.
    willReadFrequently: false,
    colorSpace: 'srgb',
  });
  if (!context) throw new Error('Canvas 2D is unavailable.');
  return context;
};

/** Makes pictures smaller, by half as often as it can: in one go the graphics
 *  chip would skip pixels, and a shuttle is only a few. */
const createShrinker = (from: PictureSize, to: PictureSize) => {
  const halves: OffscreenCanvasRenderingContext2D[] = [];
  let { width, height } = from;
  while (width > 2 * to.width) {
    width /= 2;
    height /= 2;
    halves.push(canvasOf(width, height));
  }
  const last = canvasOf(to.width, to.height);
  return (sample: VideoSample): Pixels => {
    let before: OffscreenCanvas | null = null;
    for (const context of [...halves, last]) {
      const { canvas } = context;
      if (before) {
        context.drawImage(before, 0, 0, canvas.width, canvas.height);
      } else {
        sample.draw(context, 0, 0, canvas.width, canvas.height);
      }
      before = canvas;
    }
    return last.getImageData(0, 0, to.width, to.height).data;
  };
};

export async function openPictures(file: Blob) {
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF],
  });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('No video track in this file.');
  const shown = {
    width: await track.getDisplayWidth(),
    height: await track.getDisplayHeight(),
  };
  const longSide = Math.max(shown.width, shown.height);
  // In steps of 8: the model halves the picture three times.
  const fit = (side: number) =>
    Math.round((side * LONG_SIDE) / longSide / 8) * 8;
  const size = { width: fit(shown.width), height: fit(shown.height) };
  const pixelsOf = createShrinker(shown, size);
  const samples = new VideoSampleSink(track);
  const packets = new EncodedPacketSink(track);
  const durationSec = await input.computeDuration();

  /** When the key pictures at these moments are: each is decoded on its own. */
  const keyTimes = async (momentAt: (nth: number) => number) => {
    const times = new Set<number>();
    for (let nth = 0; nth < BACKGROUND_PICTURES; nth++) {
      const key = await packets.getKeyPacket(Math.max(0, momentAt(nth)), {
        metadataOnly: true,
      });
      if (key) times.add(key.timestamp);
    }
    return [...times].sort((a, b) => a - b);
  };
  let latest: { times: string; background: Pixels } | null = null;

  return {
    size,
    /** Every picture between two moments. Read its pixels before the next. */
    async *between(startMs: number, endMs: number) {
      for await (const sample of samples.samples(
        startMs / 1000,
        endMs / 1000
      )) {
        try {
          yield {
            ms: sample.timestamp * 1000,
            readPixels: () => pixelsOf(sample),
          };
        } finally {
          sample.close();
        }
      }
    },
    /** The place without the players, as it was around a moment. */
    backgroundAt: async (ms: number): Promise<Pixels> => {
      const middle = (BACKGROUND_PICTURES - 1) / 2;
      let times = await keyTimes(
        (nth) => ms / 1000 + (nth - middle) * BACKGROUND_STEP_SEC
      );
      if (times.length < MIN_BACKGROUND_PICTURES) {
        times = await keyTimes(
          (nth) => (durationSec * nth) / (BACKGROUND_PICTURES - 1)
        );
      }
      if (latest?.times !== times.join()) {
        const pictures: Pixels[] = [];
        for await (const sample of samples.samplesAtTimestamps(times)) {
          if (!sample) continue;
          pictures.push(pixelsOf(sample));
          sample.close();
        }
        latest = { times: times.join(), background: backgroundOf(pictures) };
      }
      return latest.background;
    },
    close: () => input.dispose(),
  };
}
