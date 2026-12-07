// Composite render with WebCodecs on the device's hardware codecs: decode the
// source, draw each frame plus the overlay snapshot active at its timestamp,
// re-encode as H.264 and mux to MP4, passing the AAC audio through untouched.

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { type Demuxed, type DemuxedSample, demuxMp4 } from './demux-mp4';

export type OverlaySnapshot = { videoTimeSec: number; bitmap: ImageBitmap };
type Range = { startSec: number; endSec: number };

const US = 1_000_000;
const MAX_QUEUE = 20;
const WHOLE: Range = { startSec: 0, endSec: Number.POSITIVE_INFINITY };

export const isWebCodecsSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'VideoEncoder' in window &&
  'VideoDecoder' in window;

// The AVC level must cover the resolution or Chrome rejects the config.
const avcCodecFor = (width: number, height: number) => {
  const px = width * height;
  if (px <= 1280 * 720) return 'avc1.42E01F';
  if (px <= 1920 * 1088) return 'avc1.4D4028';
  if (px <= 2560 * 1440) return 'avc1.4D4032';
  return 'avc1.640033';
};

const overlayAt = (overlays: OverlaySnapshot[], tSec: number) =>
  overlays.findLast((o) => o.videoTimeSec <= tSec) ?? overlays[0];

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

// Delta frames need the keyframe before the in-point; frames decoded only to
// reach it are dropped at draw time.
const samplesIn = ({ samples, timescale }: Demuxed, range: Range) => {
  const sec = (s: DemuxedSample) => s.cts / timescale;
  const last = samples.at(-1);
  if (!last || sec(last) + last.duration / timescale <= range.startSec) {
    throw new Error('The clip starts after the recording ends.');
  }
  const key = samples.findLastIndex(
    (s) => s.isSync && sec(s) <= range.startSec
  );
  const subset = samples
    .slice(Math.max(0, key))
    .filter((s) => sec(s) <= range.endSec);
  if (subset.length === 0) throw new Error('The clip has no video frames.');
  return subset;
};

const muxAudio = (
  muxer: Muxer<ArrayBufferTarget>,
  src: Demuxed,
  range: Range
) => {
  const a = src.audio;
  if (!a) return;
  const meta = {
    decoderConfig: {
      codec: 'mp4a.40.2',
      sampleRate: a.sampleRate,
      numberOfChannels: a.channels,
      description: a.config,
    },
  };
  const start = range.startSec * a.timescale;
  for (const s of a.samples) {
    if (s.cts + s.duration <= start || s.cts > range.endSec * a.timescale) {
      continue;
    }
    const at = (Math.max(0, s.cts - start) * US) / a.timescale;
    const duration = (s.duration * US) / a.timescale;
    muxer.addAudioChunkRaw(
      s.data,
      s.isSync ? 'key' : 'delta',
      at,
      duration,
      meta
    );
  }
};

/** `overlays` ascending by time (empty = clean footage); a `range` cuts a clip
 *  and rebases it to start at 0. */
export async function encodeVideo(
  file: Blob,
  overlays: OverlaySnapshot[],
  range: Range = WHOLE,
  onProgress?: (ratio: number) => void
): Promise<Blob> {
  if (!isWebCodecsSupported()) {
    throw new Error('This browser can’t encode video (no WebCodecs).');
  }
  const src = await demuxMp4(file);
  const { width, height, timescale } = src;
  const samples = range === WHOLE ? src.samples : samplesIn(src, range);
  const encoderConfig: VideoEncoderConfig = {
    codec: avcCodecFor(width, height),
    width,
    height,
    bitrate: Math.max(2_000_000, Math.min(20_000_000, width * height * 4)),
    framerate: 30,
    avc: { format: 'avc' },
    hardwareAcceleration: 'prefer-hardware',
    latencyMode: 'realtime',
  };
  const decoderConfig: VideoDecoderConfig = {
    codec: src.codec,
    codedWidth: width,
    codedHeight: height,
    description: src.description,
  };
  if (!(await VideoEncoder.isConfigSupported(encoderConfig)).supported) {
    throw new Error(`This browser can’t encode H.264 at ${width}×${height}.`);
  }
  if (!(await VideoDecoder.isConfigSupported(decoderConfig)).supported) {
    throw new Error(`This browser can’t decode ${src.codec}.`);
  }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width, height },
    audio: src.audio
      ? {
          codec: 'aac',
          numberOfChannels: src.audio.channels,
          sampleRate: src.audio.sampleRate,
        }
      : undefined,
    fastStart: 'in-memory',
    // Sources often start at a non-zero composition time; shift both tracks
    // together so audio stays in sync.
    firstTimestampBehavior: 'cross-track-offset',
  });
  // Explicit sRGB: some Chromium builds throw building a VideoFrame from a
  // canvas whose colorSpace is undefined.
  const ctx = new OffscreenCanvas(width, height).getContext('2d', {
    colorSpace: 'srgb',
  });
  if (!ctx) throw new Error('Canvas 2D is unavailable.');

  let failure: unknown = null;
  const fail = (error: unknown) => {
    failure ??= error;
  };
  let chunks = 0;
  let processed = 0;
  // Encoders attach decoderConfig to the first chunk only; the muxer wants it
  // on every chunk.
  let firstMeta: EncodedVideoChunkMetadata | undefined;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig) firstMeta = meta;
      try {
        muxer.addVideoChunk(chunk, meta?.decoderConfig ? meta : firstMeta);
        chunks += 1;
      } catch (error: unknown) {
        fail(error);
      }
    },
    error: fail,
  });
  encoder.configure(encoderConfig);

  const startUs = range.startSec * US;
  const decoder = new VideoDecoder({
    output: (frame) => {
      const ts = frame.timestamp;
      const duration = frame.duration ?? US / 30;
      try {
        if (ts + duration <= startUs || ts > range.endSec * US) return;
        ctx.drawImage(frame, 0, 0, width, height);
        const overlay = overlayAt(overlays, ts / US);
        if (overlay) ctx.drawImage(overlay.bitmap, 0, 0, width, height);
        const composed = new VideoFrame(ctx.canvas, {
          timestamp: Math.max(0, ts - startUs),
          duration,
        });
        encoder.encode(composed);
        composed.close();
      } finally {
        frame.close();
        processed += 1;
        if (processed % 30 === 0) onProgress?.(processed / samples.length);
      }
    },
    error: fail,
  });
  decoder.configure(decoderConfig);

  // Back-pressure on both queues: decoded frames hold GPU memory, and letting
  // them pile up behind the encoder gets the decoder killed.
  for (const s of samples) {
    while (
      decoder.decodeQueueSize > MAX_QUEUE ||
      encoder.encodeQueueSize > MAX_QUEUE
    ) {
      await tick();
    }
    if (failure) break;
    decoder.decode(
      new EncodedVideoChunk({
        type: s.isSync ? 'key' : 'delta',
        timestamp: (s.cts * US) / timescale,
        duration: (s.duration * US) / timescale,
        data: s.data,
      })
    );
  }
  await decoder.flush().catch(fail);
  await encoder.flush().catch(fail);
  decoder.close();
  encoder.close();
  if (failure) throw failure;
  if (chunks === 0) throw new Error('No frames were encoded.');
  onProgress?.(1);
  muxAudio(muxer, src, range);
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
