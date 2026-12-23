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
import { backgroundOf, type Pixels } from './moving-spots';

/** The longer side: a shuttle on a phone's video is about as big then as in
 *  the ones the model learned from. */
const LONG_SIDE = 768;
/** Pictures for the still background, and how far apart. */
const BACKGROUND_PICTURES = 15;
const BACKGROUND_STEP_SEC = 4;
/** Fewer than this around a moment, and the whole video is used. */
const MIN_BACKGROUND_PICTURES = 5;

export async function openPictures(file: Blob) {
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF],
  });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('No video track in this file.');
  const shown = [await track.getDisplayWidth(), await track.getDisplayHeight()];
  // In steps of 8: the model halves the picture three times.
  const [width, height] = shown.map(
    (side) => Math.round((side * LONG_SIDE) / Math.max(...shown) / 8) * 8
  ) as [number, number];
  const context = new OffscreenCanvas(width, height).getContext('2d', {
    willReadFrequently: true,
    colorSpace: 'srgb',
  });
  if (!context) throw new Error('Canvas 2D is unavailable.');
  context.imageSmoothingQuality = 'medium';
  const pixelsOf = (sample: VideoSample): Pixels => {
    sample.draw(context, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  };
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
    size: { width, height },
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
