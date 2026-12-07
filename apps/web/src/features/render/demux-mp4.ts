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

type Track = { timescale: number; samples: DemuxedSample[] };

export type Demuxed = Track & {
  codec: string;
  description: Uint8Array;
  width: number;
  height: number;
  audio:
    | (Track & { config: Uint8Array; sampleRate: number; channels: number })
    | null;
};

type ConfigBox = { write: (ds: DataStream) => void };
type SampleEntry = Partial<
  Record<'avcC' | 'hvcC' | 'vpcC' | 'av1C', ConfigBox>
>;

const DECODABLE = /^(avc1|avc3|hvc1|hev1|vp09|av01)/;
const AAC_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025,
  8000, 7350,
];

// VideoDecoder wants the codec config box's body, without its 8-byte header.
const codecDescription = (entry: SampleEntry | undefined) => {
  const box = entry?.avcC ?? entry?.hvcC ?? entry?.vpcC ?? entry?.av1C;
  if (!box) return null;
  const ds = new DataStream(undefined, 0, Endianness.BIG_ENDIAN);
  box.write(ds);
  return new Uint8Array(ds.buffer, 8);
};

// A 2-byte AudioSpecificConfig from the parsed rate and channels rather than
// the esds tree; covers AAC at the standard rates, i.e. ~every phone camera.
const aacConfig = (rate: number, channels: number, codec: string) => {
  const profile = Number.parseInt(codec.split('.')[2] ?? '2', 10);
  const freq = AAC_RATES.indexOf(rate);
  if (freq < 0 || channels < 1 || channels > 7) return null;
  return new Uint8Array([
    ((profile << 3) | (freq >> 1)) & 0xff,
    (((freq & 1) << 7) | (channels << 3)) & 0xff,
  ]);
};

const toSamples = (samples: Sample[]): DemuxedSample[] =>
  samples.flatMap((s) =>
    s.data
      ? [{ data: s.data, isSync: s.is_sync, cts: s.cts, duration: s.duration }]
      : []
  );

const readVideo = (file: ReturnType<typeof createFile>, info: Movie) => {
  const v = info.videoTracks?.[0];
  if (!v?.video) throw new Error('No video track in this file');
  const trak = file.getTrackById(v.id) as unknown as {
    mdia?: { minf?: { stbl?: { stsd?: { entries?: SampleEntry[] } } } };
  };
  const description = codecDescription(
    trak.mdia?.minf?.stbl?.stsd?.entries?.[0]
  );
  if (!description || !DECODABLE.test(v.codec)) {
    throw new Error(`Unsupported video codec: ${v.codec}`);
  }
  const { width, height } = v.video;
  return {
    id: v.id,
    codec: v.codec,
    description,
    width,
    height,
    timescale: v.timescale,
  };
};

const readAudio = (info: Movie) => {
  const a = info.audioTracks?.[0];
  if (!a?.audio || !a.codec.startsWith('mp4a')) return null;
  const { sample_rate: sampleRate, channel_count: channels } = a.audio;
  const config = aacConfig(sampleRate, channels, a.codec);
  return config
    ? { id: a.id, config, sampleRate, channels, timescale: a.timescale }
    : null;
};

// Reads the whole file first: camera files often put `moov` last, and mp4box
// needs random access to reach the sample bytes after it.
const demux = async (blob: Blob): Promise<Demuxed> => {
  const file = createFile();
  let result: (Demuxed & { videoId: number; audioId: number | null }) | null =
    null;
  let failure: unknown = null;
  file.onError = (e: string) => {
    failure = new Error(`mp4box: ${e}`);
  };
  file.onReady = (info: Movie) => {
    try {
      const { id: videoId, ...video } = readVideo(file, info);
      const audio = readAudio(info);
      file.setExtractionOptions(videoId, null, { nbSamples: 100 });
      if (audio) file.setExtractionOptions(audio.id, null, { nbSamples: 100 });
      result = {
        ...video,
        videoId,
        samples: [],
        audioId: audio?.id ?? null,
        audio: audio && { ...audio, samples: [] },
      };
      file.start();
    } catch (error: unknown) {
      failure = error;
    }
  };
  file.onSamples = (id: number, _user: unknown, samples: Sample[]) => {
    const track =
      id === result?.videoId
        ? result
        : id === result?.audioId
          ? result.audio
          : null;
    track?.samples.push(...toSamples(samples));
  };
  const buffer = (await blob.arrayBuffer()) as MP4BoxBuffer;
  buffer.fileStart = 0;
  file.appendBuffer(buffer);
  file.flush();
  if (failure) throw failure;
  if (!result) throw new Error('Could not read this file as MP4');
  return result;
};

// One demux per file: per-clip exports would otherwise re-read a multi-GB
// recording once per clip.
const cache = new WeakMap<Blob, Promise<Demuxed>>();

export const demuxMp4 = (blob: Blob): Promise<Demuxed> => {
  const cached = cache.get(blob);
  if (cached) return cached;
  const pending = demux(blob);
  cache.set(blob, pending);
  pending.catch(() => cache.delete(blob));
  return pending;
};
