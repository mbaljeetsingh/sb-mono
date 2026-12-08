import { eventsAt, replayStateAt } from '@sb/sync';
import { useMemo } from 'react';
import type { ReplayMatch } from './use-replay-match';

// Overlay themes are sized against OBS's 1920×1080 browser source. Mounting
// one at the stage's ~1000px would double the bug's share of the frame, so it
// renders in a virtual broadcast-width frame scaled to the box; the size
// option widens or narrows that frame.
const BROADCAST_WIDTH = 1920;
export const OVERLAY_SIZES = { s: 0.8, m: 1, l: 1.2 } as const;
export type OverlaySize = keyof typeof OVERLAY_SIZES;

type ScoreOverlayProps = {
  match: ReplayMatch;
  atMs: number | null;
  width: number;
  height: number;
  size: OverlaySize;
};

export function ScoreOverlay({
  match,
  atMs,
  width,
  height,
  size,
}: ScoreOverlayProps) {
  const { events, preset, config, theme, themeProps } = match;
  const state = useMemo(
    () => replayStateAt(events, preset, config, atMs ?? 0),
    [events, preset, config, atMs]
  );
  // Themes that draw the run of play (Chair) get the log up to this frame.
  const played = useMemo(() => eventsAt(events, atMs ?? 0), [events, atMs]);
  const frameWidth = BROADCAST_WIDTH / OVERLAY_SIZES[size];
  const scale = width > 0 ? width / frameWidth : 0;
  const Theme = theme.component;
  // Broadcast colours, as on /overlay: dark mode must not tint the video.
  return (
    <div
      className="light absolute top-0 left-0 origin-top-left"
      style={{
        width: frameWidth,
        height: scale > 0 ? height / scale : 0,
        transform: `scale(${scale})`,
      }}
    >
      <Theme state={state} {...themeProps} events={played} />
    </div>
  );
}
