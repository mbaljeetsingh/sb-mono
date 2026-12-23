// When a picked video was filmed, for a match's video (features/video).
//
// "Is this file the right match?" — answered from the MP4/QuickTime container
// itself: the moov→mvhd box carries creation_time + duration, written by the
// camera and preserved by any byte-copy (AirDrop, iCloud, Files, USB). Only a
// re-encode (editor export, WhatsApp compression) rewrites it. Android stamps
// the end of the recording instead of the start, see `isStopTime`; an iPhone
// that converts the video while it is being picked stamps the moment of the
// conversion, see `isConvertedNow`. When the container has nothing usable
// (WebM, stripped metadata, a clock that ran ahead), we fall back to the
// filesystem's lastModified — which for a camera-roll original approximates
// when the recording FINISHED, but is reset by some transfer paths, hence
// second choice.

import { isIPhoneOrIPad } from './is-iphone-or-ipad';
import { boxesIn, findBox, readView, wholeFile } from './mp4-boxes';

/** The length is the container's own, if it says. */
export type RecordingTime = { durationMs: number | null } & (
  | { source: 'container'; startMs: number }
  | { source: 'file'; endMs: number }
);

export type RecordingFit = {
  verdict: 'likely' | 'partial' | 'unlikely';
  /** Fraction of the match's event window the recording covers, 0–1. */
  coverage: number;
  recStartMs: number;
  recEndMs: number;
  /** Where the window came from — mtime-derived verdicts deserve hedging. */
  source: RecordingTime['source'];
};

/** Seconds between the QuickTime epoch (1904-01-01) and the Unix epoch. */
const QT_EPOCH_OFFSET_S = 2_082_844_800;
/** `stampMs` is the header's creation_time: when filming started or stopped. */
type MovieHeader = { stampMs: number; durationMs: number | null };

const parseMvhd = async (
  file: File,
  offset: number
): Promise<MovieHeader | null> => {
  // version(1) flags(3), then v0: creation(4) modification(4) timescale(4)
  // duration(4); v1 widens creation/modification/duration to 8 bytes.
  const v = await readView(file, offset, 4);
  if (!v) return null;
  const version = v.getUint8(0);
  const body = await readView(file, offset + 4, version === 1 ? 28 : 16);
  if (!body) return null;
  const creationS =
    version === 1 ? Number(body.getBigUint64(0)) : body.getUint32(0);
  const timescale = version === 1 ? body.getUint32(16) : body.getUint32(8);
  const duration =
    version === 1 ? Number(body.getBigUint64(20)) : body.getUint32(12);
  // creation 0 = "not set"; anything before the Unix epoch is garbage.
  if (creationS <= QT_EPOCH_OFFSET_S) return null;
  return {
    stampMs: (creationS - QT_EPOCH_OFFSET_S) * 1000,
    durationMs:
      timescale > 0 ? Math.round((duration / timescale) * 1000) : null,
  };
};

/** Android's recorder signs its files with `com.android.*` keys in moov/meta. */
const hasAndroidKeys = async (
  file: File,
  offset: number,
  length: number
): Promise<boolean> => {
  const meta = await readView(file, offset, Math.min(length, 4096));
  return (
    meta !== null && new TextDecoder().decode(meta).includes('com.android.')
  );
};

const readMovieHeader = async (
  file: File
): Promise<(MovieHeader & { isAndroid: boolean }) | null> => {
  const movie = await findBox(file, wholeFile(file), 'moov');
  if (!movie) return null;
  let header: MovieHeader | null = null;
  let isAndroid = false;
  for await (const { type, body, end } of boxesIn(file, movie)) {
    if (type === 'mvhd') header = await parseMvhd(file, body);
    if (type === 'meta')
      isAndroid = await hasAndroidKeys(file, body, end - body);
  }
  return header && { ...header, isAndroid };
};

/** When filming started, from a name like 20250614_103000.mp4. */
const startFromName = (name: string): number | null => {
  const match = /(20\d\d)(\d\d)(\d\d)[_-]?(\d\d)(\d\d)(\d\d)/.exec(name);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  // Pixels (PXL_…) name files in UTC, other phones in their local time.
  const zone = name.startsWith('PXL_') ? 'Z' : '';
  const ms = Date.parse(
    `${year}-${month}-${day}T${hour}:${minute}:${second}${zone}`
  );
  return Number.isNaN(ms) ? null : ms;
};

/** Pauses while filming, on top of the video's own length. */
const MAX_PAUSED_MS = 10 * 60 * 1000;

/**
 * Does the header's stamp mark when filming STOPPED? Android writes the
 * header, and the time in it, when filming stops. A copy re-encoded by Google
 * keeps the stamp but loses Android's signature, so a start time in the file
 * name decides first. With neither, the stamp is read as the start.
 */
const isStopTime = (
  name: string,
  stampMs: number,
  durationMs: number,
  isAndroid: boolean
): boolean => {
  const startMs = startFromName(name);
  if (startMs !== null) {
    const elapsedMs = stampMs - startMs;
    if (Math.abs(elapsedMs) < durationMs / 2) return false;
    if (elapsedMs > 0 && elapsedMs < durationMs + MAX_PAUSED_MS) return true;
    // Named in another time zone: the name can't tell.
  }
  return isAndroid;
};

/** File dates come in whole seconds and may trail the header a little. */
const FILE_DATE_SLACK_MS = 60 * 1000;

/** A long video takes a phone many minutes to convert. */
const CONVERTED_WITHIN_MS = 60 * 60 * 1000;

/**
 * Was the video, whose header is later than its file, converted while it was
 * being picked? iOS turns HEVC into H.264 for a web page and stamps the copy
 * with the time of the conversion, but dates the file as Photos does: when
 * filming started. Otherwise the camera's clock ran ahead (many write their
 * local time as if it were UTC), which makes it any time at all.
 */
const isConvertedNow = (stampMs: number): boolean => {
  const agoMs = Date.now() - stampMs;
  return (
    isIPhoneOrIPad() &&
    agoMs > -FILE_DATE_SLACK_MS &&
    agoMs < CONVERTED_WITHIN_MS
  );
};

/** Best-effort "when was this filmed" for a picked video file. */
export const readRecordingTime = async (
  file: File
): Promise<RecordingTime | null> => {
  const { lastModified } = file;
  let durationMs: number | null = null;
  try {
    const header = await readMovieHeader(file);
    if (header) {
      const { stampMs, isAndroid } = header;
      ({ durationMs } = header);
      // A copy is never older than its own header, if the clock was right.
      const isAhead =
        lastModified > 0 && stampMs - lastModified > FILE_DATE_SLACK_MS;
      if (isAhead && isConvertedNow(stampMs)) {
        return { source: 'container', startMs: lastModified, durationMs };
      }
      if (!isAhead) {
        const startMs =
          durationMs && isStopTime(file.name, stampMs, durationMs, isAndroid)
            ? stampMs - durationMs
            : stampMs;
        return { source: 'container', startMs, durationMs };
      }
    }
  } catch {
    // Unparseable container — fall through to the filesystem stamp.
  }
  return lastModified > 0
    ? { source: 'file', endMs: lastModified, durationMs }
    : null;
};

/** Camera-vs-scoring-device clock skew allowance. Deliberately tight: club
 * evenings put matches 5–10 minutes apart, so a generous tolerance would let
 * the PREVIOUS match's recording pass as this one. Phone clocks are
 * NTP-synced; a few minutes covers action cameras set by hand. */
const CLOCK_SKEW_MS = 3 * 60 * 1000;

/**
 * Compare the recording's time window against the match's event window and
 * score by TRUE overlap: 'likely' = the recording covers (nearly) the whole
 * match, 'partial' = some of it (recording stopped early / started late),
 * 'unlikely' = no overlap at all — almost certainly a different match.
 *
 * The skew allowance is applied only to the 'likely' threshold: a genuinely
 * overlapping recording still clears the bar despite camera-vs-scorer clock
 * drift, but padding the overlap itself would let the PREVIOUS match's clip
 * (gaps under 3 minutes on a club evening) score as a fit for this one.
 *
 * Duration fallbacks, in order: the container's own value, the mounted
 * <video>'s duration, then "assume it at least spans the match" — the last
 * keeps mtime-only files rankable before any of them is mounted. Returns
 * null when there's nothing to compare (no rec, no match window, or a
 * zero-width window such as a walkover).
 */
export const assessRecordingFit = (
  rec: RecordingTime | null,
  videoDurationMs: number,
  matchStartMs: number | null,
  matchEndMs: number | null
): RecordingFit | null => {
  if (!rec || matchStartMs === null || matchEndMs === null) return null;
  const matchDurationMs = matchEndMs - matchStartMs;
  if (matchDurationMs <= 0) return null;
  // `> 0`, not `!== null`: fragmented MP4s and crash-truncated files carry
  // an mvhd duration of 0, which must fall through, not win.
  const containerDurationMs =
    rec.durationMs !== null && rec.durationMs > 0 ? rec.durationMs : null;
  const duration =
    containerDurationMs ??
    (videoDurationMs > 0 ? videoDurationMs : matchDurationMs);
  const recStartMs =
    rec.source === 'container' ? rec.startMs : rec.endMs - duration;
  const recEndMs = recStartMs + duration;
  const trueOverlapMs =
    Math.min(recEndMs, matchEndMs) - Math.max(recStartMs, matchStartMs);
  const paddedOverlapMs =
    Math.min(recEndMs + CLOCK_SKEW_MS, matchEndMs) -
    Math.max(recStartMs - CLOCK_SKEW_MS, matchStartMs);
  const coverage = Math.min(1, Math.max(0, trueOverlapMs / matchDurationMs));
  const verdict =
    trueOverlapMs <= 0
      ? 'unlikely'
      : paddedOverlapMs / matchDurationMs >= 0.9
        ? 'likely'
        : 'partial';
  return { verdict, coverage, recStartMs, recEndMs, source: rec.source };
};

/** How much of the match it covers, like "about 8%". */
export const percentOf = ({ coverage }: RecordingFit): string =>
  `about ${Math.max(1, Math.round(coverage * 100))}%`;

export type RankedRecording = {
  file: File;
  time: RecordingTime | null;
  fit: RecordingFit | null;
};

/**
 * "I filmed the whole evening — which file is this match?" Parse every
 * candidate's container timestamp and rank by coverage of the match window,
 * best first. Files without container metadata are windowed from their mtime
 * with a match-length duration assumption (see assessRecordingFit), so an
 * all-mtime session still ranks by timing instead of OS enumeration order.
 */
export const rankRecordings = async (
  files: readonly File[],
  matchStartMs: number,
  matchEndMs: number
): Promise<RankedRecording[]> => {
  const ranked = await Promise.all(
    files.map(async (file) => {
      const time = await readRecordingTime(file);
      const fit = assessRecordingFit(time, 0, matchStartMs, matchEndMs);
      return { file, time, fit };
    })
  );
  return ranked.sort(
    (a, b) => (b.fit?.coverage ?? -1) - (a.fit?.coverage ?? -1)
  );
};
