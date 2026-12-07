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
  type VideoSample,
} from 'mediabunny';

export type OverlaySnapshot = { videoTimeSec: number; bitmap: ImageBitmap };
type Range = { startSec: number; endSec: number };

export const isWebCodecsSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'VideoEncoder' in window &&
  'VideoDecoder' in window;

const overlayAt = (overlays: OverlaySnapshot[], tSec: number) =>
  overlays.findLast((o) => o.videoTimeSec <= tSec) ?? overlays[0];

// Frames reach `process` already rebased to the trim start; overlay times are
// on the source's timeline.
const drawOverlays = (overlays: OverlaySnapshot[], startSec: number) => {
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
    const overlay = overlayAt(overlays, sample.timestamp + startSec);
    if (overlay) ctx.drawImage(overlay.bitmap, 0, 0, width, height);
    return ctx.canvas;
  };
};

const discardReason = async ({ track, reason }: DiscardedTrack) => {
  if (reason === 'no_encodable_target_codec' && track.isVideoTrack()) {
    const [w, h] = [
      await track.getDisplayWidth(),
      await track.getDisplayHeight(),
    ];
    return `This browser can’t encode H.264 at ${w}×${h}.`;
  }
  const codec = (await track.getCodec()) ?? 'this video';
  return `This browser can’t decode ${codec}.`;
};

/** `overlays` ascending by time (empty = clean footage); a `range` cuts a clip
 *  and rebases it to start at 0. */
export async function encodeVideo(
  file: Blob,
  overlays: OverlaySnapshot[],
  range?: Range,
  onProgress?: (ratio: number) => void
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
    const startSec = range?.startSec ?? 0;
    if (range && startSec >= (await input.computeDuration())) {
      throw new Error('The clip starts after the recording ends.');
    }
    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      output: new Output({
        format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
        target,
      }),
      tracks: 'primary',
      // An explicit start keeps output time = source time − startSec.
      trim: { start: startSec, end: range?.endSec },
      video: async (track) => {
        const px =
          (await track.getDisplayWidth()) * (await track.getDisplayHeight());
        return {
          codec: 'avc',
          // Copying packets would snap a clean clip's in-point to a keyframe.
          forceTranscode: true,
          quality: new Quality({
            bitrate: Math.max(2_000_000, Math.min(20_000_000, px * 4)),
          }),
          hardwareAcceleration: 'prefer-hardware',
          process:
            overlays.length > 0 ? drawOverlays(overlays, startSec) : undefined,
        };
      },
      showWarnings: false,
    });
    const dropped = conversion.discardedTracks.find((d) =>
      d.track.isVideoTrack()
    );
    if (dropped) throw new Error(await discardReason(dropped));
    if (!conversion.utilizedTracks.some((t) => t.isVideoTrack())) {
      throw new Error('No video track in this file.');
    }
    // Fires per frame; the UI only needs whole percents.
    let percent = -1;
    conversion.onProgress = (ratio) => {
      if (Math.floor(ratio * 100) === percent) return;
      percent = Math.floor(ratio * 100);
      onProgress?.(ratio);
    };
    await conversion.execute();
    if (!target.buffer) throw new Error('No frames were encoded.');
    onProgress?.(1);
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    input.dispose();
  }
}
