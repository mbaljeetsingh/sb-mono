import { useEffect, useState } from 'react';
import { nativeSaveFile } from '@/app/native-shell';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/errors';
import { isNative } from '@/lib/native';
import { formatClockMs } from '@/lib/highlight-clips';
import { planForWindow } from '@/lib/render-sync';
import type { SnapshotPlanEntry } from '@/lib/snapshot-plan';
import type { ClipCard } from './clip-cards';
import {
  encodeVideo,
  isWebCodecsSupported,
  type OverlaySnapshot,
} from './encode-video';

type Capture = (
  plan: readonly SnapshotPlanEntry[],
  onProgress: (ratio: number) => void
) => Promise<OverlaySnapshot[]>;

// Overlay capture is the short first phase; encoding dominates.
const CAPTURE_SHARE = 0.2;

// In the app a WebView ignores <a download>: the share sheet saves instead,
// and resolves once it closes, so clips save one at a time (a second sheet
// can't open over the first).
const download = (blob: Blob, filename: string): Promise<void> => {
  if (isNative) {
    return nativeSaveFile(blob, filename).catch(
      fail('Saving the video failed')
    );
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return Promise.resolve();
};

const fail = (what: string) => (error: unknown) => {
  console.warn(`[render] ${what}`, error);
  toast.error(what, { description: errorMessage(error) });
};

export function useRenderExport(
  file: File,
  plan: readonly SnapshotPlanEntry[],
  capture: Capture,
  beforeExport: () => void
) {
  /** What's exporting — 'full' or a clip id — and how far along (0–1). */
  const [job, setJob] = useState<{ target: string; ratio: number } | null>(
    null
  );
  const [output, setOutput] = useState<{ blob: Blob; url: string } | null>(
    null
  );
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'match';

  useEffect(() => {
    if (!output) return;
    return () => URL.revokeObjectURL(output.url);
  }, [output]);

  const run = async (
    target: string,
    overlayPlan: readonly SnapshotPlanEntry[],
    range?: { startSec: number; endSec: number }
  ) => {
    beforeExport();
    const report = (ratio: number) => setJob({ target, ratio });
    report(0);
    let overlays: OverlaySnapshot[] = [];
    try {
      overlays = await capture(overlayPlan, (r) => report(r * CAPTURE_SHARE));
      return await encodeVideo(file, overlays, range, (r) =>
        report(CAPTURE_SHARE + r * (1 - CAPTURE_SHARE))
      );
    } finally {
      for (const o of overlays) o.bitmap.close();
      setJob(null);
    }
  };

  const renderFull = () =>
    run('full', plan)
      .then((blob) => {
        setOutput({ blob, url: URL.createObjectURL(blob) });
        toast.success('Render complete');
      })
      .catch(fail('Render failed'));

  // Clean clips skip the overlay, so they need no anchor either.
  const renderClip = async (card: ClipCard, withScore: boolean) => {
    const range = { startSec: card.startMs / 1000, endSec: card.endMs / 1000 };
    const overlayPlan = withScore
      ? planForWindow(plan, range.startSec, range.endSec)
      : [];
    if (withScore && overlayPlan.length === 0) {
      toast.error('Sync at least one game before exporting clips with score');
      return;
    }
    const at = formatClockMs(card.startMs).replace(':', 'm');
    const name = `${baseName}-${card.kind}-${at}s${withScore ? '' : '-clean'}.mp4`;
    await run(card.id, overlayPlan, range)
      .then((blob) => download(blob, name))
      .catch(fail('Clip export failed'));
  };

  const renderClips = async (
    cards: readonly ClipCard[],
    withScore: boolean
  ) => {
    // Saves after the first land outside the click gesture, which Chromium
    // gates behind a "multiple downloads" prompt. The app asks per clip.
    if (cards.length > 1 && !isNative) {
      toast.info('If your browser asks to allow multiple downloads, allow it.');
    }
    for (const card of cards) await renderClip(card, withScore);
  };

  return {
    isSupported: isWebCodecsSupported(),
    job,
    outputUrl: output?.url ?? null,
    downloadOutput: () => {
      if (output) void download(output.blob, `${baseName}-overlay.mp4`);
    },
    renderFull,
    renderClip,
    renderClips,
  };
}

export type RenderExport = ReturnType<typeof useRenderExport>;
