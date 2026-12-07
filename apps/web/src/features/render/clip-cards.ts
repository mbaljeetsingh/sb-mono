import {
  type ClipKind,
  formatClockMs,
  type VideoHighlightClip,
} from '@/lib/highlight-clips';

/** A clip the operator marked on the timeline — video time only, since the
 *  log can't see the moments worth keeping for other reasons. */
export type ManualClip = { id: string; startMs: number; endMs: number };

export type SideFilter = 'all' | 'A' | 'B';

export type ClipCard = {
  id: string;
  kind: ClipKind;
  title: string;
  meta: string;
  startMs: number;
  endMs: number;
};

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

export const clipTitle = (clip: VideoHighlightClip): string => {
  const unit = clip.unit === 'set' ? 'Set' : 'Game';
  switch (clip.kind) {
    case 'match-point':
      return 'Match point';
    case 'game-point':
      return `${unit} ${clip.gameIndex + 1} won`;
    case 'point-saved':
      return `${clip.saved === 'match' ? 'Match' : clip.saved === 'set' ? 'Set' : 'Game'} point saved`;
    case 'clutch':
      return 'Clutch point';
    case 'long-rally':
      return 'Long rally';
  }
};

/** Auto clips (filtered by the side that won the point; manual clips have no
 *  side and always pass) and manual ones, in video order. */
export const buildClipCards = (
  clips: readonly VideoHighlightClip[],
  manual: readonly ManualClip[],
  side: SideFilter
): ClipCard[] => {
  const auto = clips
    .filter((c) => side === 'all' || c.side === side)
    .map((c) => ({
      id: c.id,
      kind: c.kind,
      title: clipTitle(c),
      meta: `${c.unit === 'set' ? 'Set' : 'Game'} ${c.gameIndex + 1} · ${c.scoreText.before} → ${c.scoreText.after} · at ${formatClockMs(c.videoStartMs)}`,
      startMs: c.videoStartMs,
      endMs: c.videoEndMs,
    }));
  const added = manual.map((m) => ({
    id: m.id,
    kind: 'manual' as const,
    title: 'Added clip',
    meta: `Marked on timeline · at ${formatClockMs(m.startMs)}`,
    startMs: m.startMs,
    endMs: m.endMs,
  }));
  return [...auto, ...added].sort((x, y) => x.startMs - y.startMs);
};
