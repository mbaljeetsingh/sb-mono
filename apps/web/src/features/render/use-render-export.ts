import { useEffect, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/errors';
import { formatClockMs } from '@/lib/highlight-clips';
import { planForWindow } from '@/lib/render-sync';
import type { SnapshotPlanEntry } from '@/lib/snapshot-plan';
import type { ClipCard } from './clip-cards';
import {
  encodeVideo,
  isWebCodecsSupported,
  type OverlaySnapshot,
} from './encode-video';

/** What's exporting: 'full' or a clip id, and how far along (0–1). */
export type ExportJob = { target: string; ratio: number };

type Options = {
  file: File;
  plan: readonly SnapshotPlanEntry[];
  capture: (
    plan: readonly SnapshotPlanEntry[],
    onProgress: (ratio: number) => void
  ) => Promise<OverlaySnapshot[]>;
  /** Stop playback so the operator can't race the capture. */
  beforeExport: () => void;
};

// Overlay capture is the short first phase; encoding dominates.
const CAPTURE_SHARE = 0.2;

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

const baseName = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'match';

export function useRenderExport({
  file,
  plan,
  capture,
  beforeExport,
}: Options) {
  const [job, setJob] = useState<ExportJob | null>(null);
  const [output, setOutput] = useState<{ blob: Blob; url: string } | null>(
    null
  );

  useEffect(() => {
    if (!output) return;
    return () => URL.revokeObjectURL(output.url);
  }, [output]);

  const run = async (
    target: string,
    overlayPlan: readonly SnapshotPlanEntry[],
    range?: { startSec: number; endSec: number }
  ): Promise<Blob> => {
    beforeExport();
    setJob({ target, ratio: 0 });
    let overlays: OverlaySnapshot[] = [];
    try {
      overlays = await capture(overlayPlan, (r) =>
        setJob({ target, ratio: r * CAPTURE_SHARE })
      );
      return await encodeVideo({
        file,
        overlays,
        range,
        onProgress: (r) =>
          setJob({ target, ratio: CAPTURE_SHARE + r * (1 - CAPTURE_SHARE) }),
      });
    } finally {
      for (const o of overlays) o.bitmap.close();
      setJob(null);
    }
  };

  const renderFull = async () => {
    try {
      const blob = await run('full', plan);
      setOutput({ blob, url: URL.createObjectURL(blob) });
      toast.success('Render complete');
    } catch (error: unknown) {
      console.warn('[render] full render failed', error);
      toast.error('Render failed', { description: errorMessage(error) });
    }
  };

  /** Clean clips skip the overlay, so they need no anchor either. */
  const renderClip = async (card: ClipCard, withScore: boolean) => {
    const range = { startSec: card.startMs / 1000, endSec: card.endMs / 1000 };
    const overlayPlan = withScore
      ? planForWindow(plan, range.startSec, range.endSec)
      : [];
    if (withScore && overlayPlan.length === 0) {
      toast.error('Sync at least one game before exporting clips with score');
      return;
    }
    try {
      const blob = await run(card.id, overlayPlan, range);
      const at = formatClockMs(card.startMs).replace(':', 'm');
      const suffix = withScore ? '' : '-clean';
      download(blob, `${baseName(file)}-${card.kind}-${at}s${suffix}.mp4`);
    } catch (error: unknown) {
      console.warn('[render] clip failed', error);
      toast.error('Clip export failed', { description: errorMessage(error) });
    }
  };

  const renderClips = async (
    cards: readonly ClipCard[],
    withScore: boolean
  ) => {
    // Saves after the first land outside the click gesture, which Chromium
    // gates behind a "multiple downloads" prompt.
    if (cards.length > 1) {
      toast.info('If your browser asks to allow multiple downloads, allow it.');
    }
    for (const card of cards) await renderClip(card, withScore);
  };

  return {
    isSupported: isWebCodecsSupported(),
    job,
    outputUrl: output?.url ?? null,
    downloadOutput: () =>
      output && download(output.blob, `${baseName(file)}-overlay.mp4`),
    renderFull,
    renderClip,
    renderClips,
  };
}
