// Composite render on the device's WebCodecs, via Mediabunny: decode the
// picked file, draw each frame plus the overlay snapshot active at its
// timestamp, re-encode as H.264 and mux to MP4. Audio is copied as-is when it
// can be (AAC from any phone camera), re-encoded otherwise.

import {
  BlobSource,
  BufferTarget,
  Conversion,
  type DiscardedTrack,
  Input,
  MP4,
  Mp4OutputFormat,
  QTFF,
  Output,
  Quality,
  StreamTarget,
  type VideoSample,
} from 'mediabunny';
import { drawTracking, type Tracked } from '@/features/tracking/draw-tracking';
import { lengthOfParts, type Part } from '@/lib/played-parts';
import type { ScratchFile } from '@/lib/scratch-file';
import { entryAt } from '@/lib/snapshot-plan';
import { keepPictures, keepSound } from './keep-parts';

/** The score as drawn on the video from a moment on: only the part of the
 *  frame it covers, since a match has a hundred of them. */
export type OverlaySnapshot = {
  videoTimeSec: number;
  bitmap: ImageBitmap;
  x: number;
  y: number;
};

export const isWebCodecsSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'VideoEncoder' in window &&
  'VideoDecoder' in window;

// Frames reach `process` already rebased to the trim start; overlay times are
// on the source's timeline.
const drawOverlays = (
  overlays: readonly OverlaySnapshot[],
  tracked: Tracked | null,
  startSec: number
) => {
  let ctx: OffscreenCanvasRenderingContext2D | null = null;
  return (sample: VideoSample) => {
    // Explicit sRGB: some Chromium builds throw building a VideoFrame from a
    // canvas whose colorSpace is undefined.
    ctx ??= new OffscreenCanvas(
      sample.displayWidth,
      sample.displayHeight
    ).getContext('2d', { colorSpace: 'srgb' });
    if (!ctx) throw new Error('Canvas 2D is unavailable.');
    const { width, height } = ctx.canvas;
    sample.draw(ctx, 0, 0, width, height);
    const sec = sample.timestamp + startSec;
    if (tracked) drawTracking(ctx, tracked, sec * 1000);
    const overlay = entryAt(overlays, sec);
    if (overlay) ctx.drawImage(overlay.bitmap, overlay.x, overlay.y);
    return ctx.canvas;
  };
};

/** The most to make in memory, where a page can't write to disk: a phone
 *  closes the tab somewhere past this. */
const MAX_IN_MEMORY = 500_000_000;

const discardReason = async ({ track, reason }: DiscardedTrack) => {
  if (reason === 'no_encodable_target_codec' && track.isVideoTrack()) {
    const [w, h] = [
      await track.getDisplayWidth(),
      await track.getDisplayHeight(),
    ];
    return `This browser can’t encode H.264 at ${w}×${h}.`;
  }
  const codec = (await track.getCodec()) ?? 'this video';
  return track.isAudioTrack()
    ? `This browser can’t save its sound (${codec}). Switch the sound off to save it without.`
    : `This browser can’t decode ${codec}.`;
};

type EncodeOptions = {
  /** What tracking found, to draw it too. */
  tracked?: Tracked | null;
  withSound: boolean;
  /** What to keep of the video, in its order and one after the other; without,
   *  all of it. */
  parts?: readonly Part[] | null;
  onProgress: (ratio: number) => void;
  /** Aborting it makes this throw. */
  signal: AbortSignal;
  /** Where to make it, when it may not fit in memory. */
  scratch?: ScratchFile | null;
};

/** `overlays` ascending by time (empty = clean footage). */
export async function encodeVideo(
  file: Blob,
  overlays: OverlaySnapshot[],
  {
    tracked = null,
    withSound,
    parts,
    onProgress,
    signal,
    scratch,
  }: EncodeOptions
): Promise<Blob> {
  if (!isWebCodecsSupported()) {
    throw new Error('This browser can’t encode video (no WebCodecs).');
  }
  // Reads by slices, so a multi-GB recording is never loaded whole. MP4 and
  // QuickTime only (what cameras write); ALL_FORMATS would add ~190 kB.
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF],
  });
  try {
    const kept = parts ?? [
      { startMs: 0, endMs: (await input.computeDuration()) * 1000 },
    ];
    const startMs = kept[0]!.startMs;
    const startSec = startMs / 1000;
    const picture = await input.getPrimaryVideoTrack();
    if (!picture) throw new Error('No video track in this file.');
    const px =
      (await picture.getDisplayWidth()) * (await picture.getDisplayHeight());
    const bitrate = Math.max(2_000_000, Math.min(20_000_000, px * 4));
    const lengthSec = lengthOfParts(kept) / 1000;
    if (!scratch && (lengthSec * bitrate) / 8 > MAX_IN_MEMORY) {
      throw new Error(
        'It’s too long to save whole in this browser. Save its highlights, or use a recent Chrome or Safari.'
      );
    }
    // An iPhone adds a spatial sound track that browsers can't read, and marks
    // it as the main one: take the one that can be.
    const sound = await input.getPrimaryAudioTrack({
      filter: async (track) => (await track.getCodec()) !== null,
    });
    const target = scratch
      ? new StreamTarget(scratch.writable, { chunked: true })
      : new BufferTarget();
    const conversion = await Conversion.init({
      input,
      output: new Output({
        // The index goes first only when it's all in memory anyway: on disk
        // that needs a guess at its size, and a wrong one fails at the end.
        format: new Mp4OutputFormat({
          fastStart: scratch ? false : 'in-memory',
        }),
        target,
      }),
      tracks: 'all',
      // An explicit start keeps output time = source time − startSec.
      trim: {
        start: startSec,
        end: parts ? kept.at(-1)!.endMs / 1000 : undefined,
      },
      audio: (track) => ({
        discard: !withSound || track !== sound,
        // Copied as it is otherwise.
        ...(kept.length > 1 && { process: keepSound(kept, startMs) }),
      }),
      video: async (track) => {
        if (track !== picture) return { discard: true };
        const draw = drawOverlays(overlays, tracked, startSec);
        // An iPhone's HDR picture as it is looks washed out wherever H.264
        // isn't expected to have it: drawn, it's in standard colours.
        const isDrawn =
          overlays.length > 0 ||
          tracked !== null ||
          (await track.hasHighDynamicRange());
        return {
          codec: 'avc',
          // Copying packets would snap a clean clip's in-point to a keyframe.
          forceTranscode: true,
          quality: new Quality({ bitrate }),
          process:
            kept.length > 1
              ? keepPictures(kept, startMs, draw)
              : isDrawn
                ? draw
                : undefined,
        };
      },
      showWarnings: false,
    });
    const dropped = conversion.discardedTracks.find(
      ({ track, reason }) =>
        reason !== 'discarded_by_user' && (track === picture || track === sound)
    );
    if (dropped) throw new Error(await discardReason(dropped));
    // Fires per frame; the UI only needs whole percents.
    let percent = -1;
    conversion.onProgress = (ratio) => {
      if (Math.floor(ratio * 100) === percent) return;
      percent = Math.floor(ratio * 100);
      onProgress(ratio);
    };
    signal.throwIfAborted();
    const stop = () => void conversion.cancel().catch(() => {});
    signal.addEventListener('abort', stop, { once: true });
    try {
      await conversion.execute();
    } finally {
      // It would keep this video in memory until the last clip is made.
      signal.removeEventListener('abort', stop);
    }
    onProgress(1);
    if (scratch) return await scratch.read();
    const buffer = target instanceof BufferTarget ? target.buffer : null;
    if (!buffer) throw new Error('No frames were encoded.');
    return new Blob([buffer], { type: 'video/mp4' });
  } finally {
    input.dispose();
  }
}
