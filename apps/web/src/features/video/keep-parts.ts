// Leaves out what's between the parts of a video while it's made anew, and moves
// up what follows.

import { type AudioSample, VideoSample } from 'mediabunny';
import { type Part, placeInParts } from '@/lib/played-parts';

type Picture = OffscreenCanvas;

/** `fromMs`: where in the video the samples' time starts. */
export const keepPictures =
  (
    parts: readonly Part[],
    fromMs: number,
    draw: (sample: VideoSample) => Picture
  ) =>
  (sample: VideoSample): VideoSample | null => {
    const ms = placeInParts(parts, sample.timestamp * 1000 + fromMs);
    if (ms === null) return null;
    return new VideoSample(draw(sample), {
      timestamp: ms / 1000,
      duration: sample.duration,
    });
  };

/** Cut to the parts exactly: a sample can be in a break at one end. */
export const keepSound =
  (parts: readonly Part[], fromMs: number) =>
  (sample: AudioSample): AudioSample[] => {
    const { sampleRate, numberOfFrames } = sample;
    const sampleMs = sample.timestamp * 1000 + fromMs;
    const frameAt = (ms: number) =>
      Math.min(
        numberOfFrames,
        Math.max(0, Math.round(((ms - sampleMs) / 1000) * sampleRate))
      );
    let beforeMs = 0;
    return parts.flatMap(({ startMs, endMs }) => {
      const placeMs = beforeMs;
      beforeMs += endMs - startMs;
      const [first, last] = [frameAt(startMs), frameAt(endMs)];
      if (first === last) return [];
      const piece = sample.trim(first, last);
      const pieceMs = sampleMs + (first / sampleRate) * 1000;
      piece.setTimestamp((placeMs + pieceMs - startMs) / 1000);
      return [piece];
    });
  };
