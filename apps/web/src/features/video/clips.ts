import {
  type ClipKind,
  formatClockMs,
  type VideoHighlightClip,
} from '@/lib/played-points';
import { clipTitle } from './point-row';

/** Added by hand: video time only, since the log can't see the moments worth
 *  keeping for other reasons. */
export type ManualClip = { id: string; startMs: number; endMs: number };

/** A part of the video that can be saved as one of its own. */
export type Clip = {
  id: string;
  kind: ClipKind;
  title: string;
  meta: string;
  /** Who won the point; null when it was added by hand. */
  side: 'A' | 'B' | null;
  startMs: number;
  endMs: number;
};

/** `sb:video-clips:{matchId}`: the clips added by hand, per file
 *  fingerprint, since their times are the video's own. */
export type StoredClips = Readonly<Record<string, readonly ManualClip[]>>;

const isManualClip = (value: unknown): value is ManualClip => {
  const { id, startMs, endMs } = (value ?? {}) as Partial<ManualClip>;
  return (
    typeof id === 'string' &&
    typeof startMs === 'number' &&
    typeof endMs === 'number'
  );
};

export const isStoredClips = (value: unknown): value is StoredClips =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every(
    (clips) => Array.isArray(clips) && clips.every(isManualClip)
  );

export const withoutClip = (
  stored: StoredClips,
  file: string,
  id: string
): StoredClips => ({
  ...stored,
  [file]: (stored[file] ?? []).filter((clip) => clip.id !== id),
});

/** Added once: one that's still there isn't doubled. */
export const withClip = (
  stored: StoredClips,
  file: string,
  clip: ManualClip
): StoredClips => ({
  ...stored,
  [file]: [...(withoutClip(stored, file, clip.id)[file] ?? []), clip],
});

const MANUAL_LOOKBACK_MS = 15_000;
const MANUAL_POST_MS = 5_000;

export const manualClipAt = (
  id: string,
  atMs: number,
  durationMs: number
): ManualClip => ({
  id,
  startMs: Math.max(0, atMs - MANUAL_LOOKBACK_MS),
  endMs: Math.min(durationMs || atMs + MANUAL_POST_MS, atMs + MANUAL_POST_MS),
});

/** The points picked by the score and the clips added by hand, in the video's
 *  order. */
export const buildClips = (
  highlights: readonly VideoHighlightClip[],
  manual: readonly ManualClip[],
  gameCount: number
): Clip[] => {
  const gameOf = (point: VideoHighlightClip) =>
    gameCount > 1
      ? `${point.unit === 'set' ? 'Set' : 'Game'} ${point.gameIndex + 1} · `
      : '';
  const picked = highlights.map((point) => ({
    id: point.id,
    kind: point.kind,
    title: clipTitle(point),
    meta: `${gameOf(point)}${point.scoreText.before} → ${point.scoreText.after} · at ${formatClockMs(point.videoStartMs)}`,
    side: point.side,
    startMs: point.videoStartMs,
    endMs: point.videoEndMs,
  }));
  const added = manual.map(({ id, startMs, endMs }) => ({
    id,
    kind: 'manual' as const,
    title: 'Added clip',
    meta: `Added by you · at ${formatClockMs(startMs)}`,
    side: null,
    startMs,
    endMs,
  }));
  return [...picked, ...added].sort((x, y) => x.startMs - y.startMs);
};
