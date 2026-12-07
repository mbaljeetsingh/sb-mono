import { domToCanvas } from 'modern-screenshot';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { SnapshotPlanEntry } from '@/lib/snapshot-plan';
import type { OverlaySnapshot } from './encode-video';
import { type OverlaySize, ScoreOverlay } from './score-overlay';
import type { ReplayMatch } from './use-replay-match';

type HostProps = {
  match: ReplayMatch;
  width: number;
  height: number;
  size: OverlaySize;
};

/**
 * Rasterizes the overlay at each plan entry for the encoder. It renders into
 * its own offscreen host at the video's native size, so the preview never
 * flickers through the plan and capture runs at scale 1. Transitions are off
 * so a score change is never caught mid-animation.
 */
export function useOverlaySnapshots() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [atMs, setAtMs] = useState<number | null>(null);

  const capture = async (
    plan: readonly SnapshotPlanEntry[],
    onProgress: (ratio: number) => void
  ): Promise<OverlaySnapshot[]> => {
    const out: OverlaySnapshot[] = [];
    try {
      for (const [i, entry] of plan.entries()) {
        flushSync(() => setAtMs(entry.replayTimeMs));
        const host = hostRef.current;
        if (!host) throw new Error('Overlay host is not mounted.');
        const canvas = await domToCanvas(host, { scale: 1 });
        out.push({
          videoTimeSec: entry.videoTimeSec,
          bitmap: await createImageBitmap(canvas),
        });
        onProgress((i + 1) / plan.length);
      }
      return out;
    } catch (error: unknown) {
      for (const o of out) o.bitmap.close();
      throw error;
    } finally {
      setAtMs(null);
    }
  };

  // Offset lives on the wrapper: hiding the captured node itself would clone
  // into a blank image.
  const host = ({ match, width, height, size }: HostProps) =>
    atMs === null ? null : (
      <div aria-hidden className="pointer-events-none fixed top-0 right-full">
        <div
          ref={hostRef}
          className="relative overflow-hidden [&_*]:animate-none! [&_*]:transition-none!"
          style={{ width, height }}
        >
          <ScoreOverlay
            match={match}
            atMs={atMs}
            width={width}
            height={height}
            size={size}
          />
        </div>
      </div>
    );

  return { capture, host };
}
