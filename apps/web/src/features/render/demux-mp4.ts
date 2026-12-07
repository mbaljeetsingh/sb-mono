// MP4 demux for the in-browser render (mp4box): the video track's codec config
// and samples, plus AAC samples for passthrough. Reads the whole file before
// parsing — camera files often put `moov` at the end, and mp4box needs random
// access to reach the sample bytes after it.

import {
  createFile,
  DataStream,
  Endianness,
  type MP4BoxBuffer,
  type Movie,
  type Sample,
} from 'mp4box';

export type DemuxedSample = {
  data: Uint8Array;
  isSync: boolean;
  cts: number;
  duration: number;
};

export type DemuxedAudio = {
  /** 2-byte AAC AudioSpecificConfig. */
  description: Uint8Array;
  sampleRate: number;
  channels: number;
  timescale: number;
  samples: DemuxedSample[];
};

export type Demuxed = {
  codec: string;
  description: Uint8Array;
  width: number;
  height: number;
  timescale: number;
  samples: DemuxedSample[];
  audio: DemuxedAudio | null;
};

type ConfigBox = { write: (ds: DataStream) => void };
type TrakLike = {
  mdia?: {
    minf?: {
      stbl?: {
        stsd?: {
          entries?: Partial<
            Record<'avcC' | 'hvcC' | 'vpcC' | 'av1C', ConfigBox>
          >[];
        };
      };
    };
  };
};

const DECODABLE = /^(avc1|avc3|hvc1|hev1|vp09|av01)/;
const AAC_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025,
  8000, 7350,
];

// VideoDecoder wants the codec config box's body, without its 8-byte header.
const codecDescription = (trak: TrakLike): Uint8Array | null => {
  const entry = trak.mdia?.minf?.stbl?.stsd?.entries?.[0];
  const box = entry?.avcC ?? entry?.hvcC ?? entry?.vpcC ?? entry?.av1C;
  if (!box) return null;
  const ds = new DataStream(undefined, 0, Endianness.BIG_ENDIAN);
  box.write(ds);
  return new Uint8Array(ds.buffer, 8);
};

// Built from the parsed rate/channels rather than walking the esds tree;
// covers AAC at the standard rates, i.e. ~every phone and camera recording.
const aacConfig = (rate: number, channels: number, codec: string) => {
  const profile = Number.parseInt(codec.split('.')[2] ?? '2', 10);
  const freq = AAC_RATES.indexOf(rate);
  if (freq < 0 || channels < 1 || channels > 7) return null;
  return new Uint8Array([
    ((profile << 3) | (freq >> 1)) & 0xff,
    (((freq & 1) << 7) | (channels << 3)) & 0xff,
  ]);
};

const toSample = (s: Sample): DemuxedSample[] =>
  s.data
    ? [{ data: s.data, isSync: s.is_sync, cts: s.cts, duration: s.duration }]
    : [];

const demux = async (blob: Blob): Promise<Demuxed> => {
  const file = createFile();
  let result: Demuxed | null = null;
  let failure: Error | null = null;
  let audioId: number | null = null;
  let videoId: number | null = null;

  file.onError = (e: string) => {
    failure = new Error(`mp4box: ${e}`);
  };
  file.onReady = (info: Movie) => {
    const v = info.videoTracks?.[0];
    if (!v?.video) {
      failure = new Error('No video track in this file');
      return;
    }
    const description = codecDescription(
      file.getTrackById(v.id) as unknown as TrakLike
    );
    if (!description || !DECODABLE.test(v.codec)) {
      failure = new Error(`Unsupported video codec: ${v.codec}`);
      return;
    }
    videoId = v.id;
    file.setExtractionOptions(v.id, null, { nbSamples: 100 });
    const a = info.audioTracks?.[0];
    const asc =
      a?.audio && a.codec.startsWith('mp4a')
        ? aacConfig(a.audio.sample_rate, a.audio.channel_count, a.codec)
        : null;
    if (a?.audio && asc) {
      audioId = a.id;
      file.setExtractionOptions(a.id, null, { nbSamples: 100 });
    }
    result = {
      codec: v.codec,
      description,
      width: v.video.width,
      height: v.video.height,
      timescale: v.timescale,
      samples: [],
      audio:
        a?.audio && asc
          ? {
              description: asc,
              sampleRate: a.audio.sample_rate,
              channels: a.audio.channel_count,
              timescale: a.timescale,
              samples: [],
            }
          : null,
    };
    file.start();
  };
  file.onSamples = (id: number, _user: unknown, samples: Sample[]) => {
    if (!result) return;
    const target =
      id === videoId
        ? result.samples
        : id === audioId
          ? result.audio?.samples
          : undefined;
    target?.push(...samples.flatMap(toSample));
  };

  const buffer = (await blob.arrayBuffer()) as MP4BoxBuffer;
  buffer.fileStart = 0;
  file.appendBuffer(buffer);
  file.flush();
  if (failure) throw failure;
  if (!result) throw new Error('Could not read this file as MP4');
  return result;
};

// Sample tables don't change between renders of one file, and per-clip
// exports would otherwise re-read a multi-GB recording once per clip.
const cache = new WeakMap<Blob, Promise<Demuxed>>();

export const demuxMp4 = (blob: Blob): Promise<Demuxed> => {
  const cached = cache.get(blob);
  if (cached) return cached;
  const pending = demux(blob);
  cache.set(blob, pending);
  pending.catch(() => cache.delete(blob));
  return pending;
};
