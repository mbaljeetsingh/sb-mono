import { domToCanvas } from 'modern-screenshot';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { drawnBox } from '@/lib/drawn-box';
import type { SnapshotPlanEntry } from '@/lib/snapshot-plan';
import type { OverlaySnapshot } from './encode-video';
import { type OverlaySize, ScoreOverlay } from './score-overlay';
import type { VideoMatch } from './use-video-match';

type HostProps = {
  match: VideoMatch;
  width: number;
  height: number;
  size: OverlaySize;
};

const cropToDrawn = async (canvas: HTMLCanvasElement) => {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable.');
  const image = ctx.getImageData(0, 0, width, height);
  // Blank (a theme with nothing to show yet) keeps one clear pixel.
  const box = drawnBox(new Uint32Array(image.data.buffer), width) ?? {
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  };
  const { x, y } = box;
  const bitmap = await createImageBitmap(canvas, x, y, box.width, box.height);
  // An iPhone allows only so much canvas in all, and frees it late.
  canvas.width = 0;
  return { x, y, bitmap };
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
    onProgress: (ratio: number) => void,
    signal: AbortSignal
  ): Promise<OverlaySnapshot[]> => {
    const out: OverlaySnapshot[] = [];
    try {
      for (const [i, entry] of plan.entries()) {
        signal.throwIfAborted();
        flushSync(() => setAtMs(entry.replayTimeMs));
        const host = hostRef.current;
        if (!host) throw new Error('Overlay host is not mounted.');
        const canvas = await domToCanvas(host, { scale: 1 });
        out.push({
          videoTimeSec: entry.videoTimeSec,
          ...(await cropToDrawn(canvas)),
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
