// In-browser composite render with WebCodecs: decode the source, draw each
// frame plus the overlay snapshot active at its timestamp, re-encode as H.264
// and mux to MP4 with the source's AAC audio passed through untouched. Runs on
// the device's hardware codecs; nothing is uploaded.

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { type DemuxedSample, demuxMp4 } from './demux-mp4';

export type OverlaySnapshot = { videoTimeSec: number; bitmap: ImageBitmap };

export type EncodeOptions = {
  file: Blob;
  /** Ascending by videoTimeSec; empty exports clean footage. */
  overlays: OverlaySnapshot[];
  /** Clip window in source seconds; output is rebased to start at 0. */
  range?: { startSec: number; endSec: number };
  onProgress?: (ratio: number) => void;
};

const US = 1_000_000;
const MAX_QUEUE = 20;

export const isWebCodecsSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'VideoEncoder' in window &&
  'VideoDecoder' in window;

// The AVC level must cover the resolution or Chrome rejects the config.
const avcCodecFor = (width: number, height: number): string => {
  const px = width * height;
  if (px <= 1280 * 720) return 'avc1.42E01F';
  if (px <= 1920 * 1088) return 'avc1.4D4028';
  if (px <= 2560 * 1440) return 'avc1.4D4032';
  return 'avc1.640033';
};

const overlayAt = (overlays: OverlaySnapshot[], tSec: number) => {
  let active = overlays[0];
  for (const o of overlays) {
    if (o.videoTimeSec > tSec) break;
    active = o;
  }
  return active;
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

// Delta frames need the keyframe before the in-point; frames decoded only to
// reach it are dropped at draw time.
const samplesInRange = (
  samples: DemuxedSample[],
  timescale: number,
  startUs: number,
  endUs: number
): DemuxedSample[] => {
  const us = (s: DemuxedSample) => (s.cts * US) / timescale;
  const last = samples.at(-1);
  if (!last || us(last) + (last.duration * US) / timescale <= startUs) {
    throw new Error('The clip starts after the recording ends.');
  }
  let key = 0;
  samples.forEach((s, i) => {
    if (us(s) <= startUs && s.isSync) key = i;
  });
  const subset = samples.slice(key).filter((s) => us(s) <= endUs);
  if (subset.length === 0) throw new Error('The clip has no video frames.');
  return subset;
};

export async function encodeVideo({
  file,
  overlays,
  range,
  onProgress,
}: EncodeOptions): Promise<Blob> {
  if (!isWebCodecsSupported()) {
    throw new Error('This browser can’t encode video (no WebCodecs).');
  }
  const src = await demuxMp4(file);
  const { width, height, timescale } = src;
  const startUs = range ? range.startSec * US : 0;
  const endUs = range ? range.endSec * US : Number.POSITIVE_INFINITY;
  const samples = range
    ? samplesInRange(src.samples, timescale, startUs, endUs)
    : src.samples;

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
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
  if (!ctx) throw new Error('Canvas 2D is unavailable.');

  let failure: unknown = null;
  let chunks = 0;
  let processed = 0;
  // Encoders only attach decoderConfig to the first chunk; the muxer reads it
  // from every chunk, so keep re-sending it.
  let firstMeta: EncodedVideoChunkMetadata | undefined;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig) firstMeta = meta;
      try {
        muxer.addVideoChunk(chunk, meta?.decoderConfig ? meta : firstMeta);
        chunks += 1;
      } catch (error: unknown) {
        failure ??= error;
      }
    },
    error: (e) => {
      failure ??= e;
    },
  });
  encoder.configure(encoderConfig);

  const decoder = new VideoDecoder({
    output: (frame) => {
      const ts = frame.timestamp;
      const duration = frame.duration ?? US / 30;
      try {
        if (ts + duration <= startUs || ts > endUs) return;
        ctx.drawImage(frame, 0, 0, width, height);
        const overlay = overlayAt(overlays, ts / US);
        if (overlay) ctx.drawImage(overlay.bitmap, 0, 0, width, height);
        const composed = new VideoFrame(canvas, {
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
    error: (e) => {
      failure ??= e;
    },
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
  const keepFirst = (error: unknown) => {
    failure ??= error;
  };
  await decoder.flush().catch(keepFirst);
  await encoder.flush().catch(keepFirst);
  decoder.close();
  encoder.close();
  if (failure) throw failure;
  if (chunks === 0) throw new Error('No frames were encoded.');
  onProgress?.(1);

  if (src.audio) {
    const a = src.audio;
    const startAu = range ? range.startSec * a.timescale : 0;
    const endAu = range ? range.endSec * a.timescale : Number.POSITIVE_INFINITY;
    const decoderConfig = {
      codec: 'mp4a.40.2',
      sampleRate: a.sampleRate,
      numberOfChannels: a.channels,
      description: a.description,
    };
    for (const s of a.samples) {
      if (s.cts + s.duration <= startAu || s.cts > endAu) continue;
      muxer.addAudioChunkRaw(
        s.data,
        s.isSync ? 'key' : 'delta',
        (Math.max(0, s.cts - startAu) * US) / a.timescale,
        (s.duration * US) / a.timescale,
        { decoderConfig }
      );
    }
  }

  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
