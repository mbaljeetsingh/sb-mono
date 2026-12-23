import { useEffect, useRef, useState } from 'react';
import { formatClockMs } from '@/lib/played-points';
import { openScratchFile, type ScratchFile } from '@/lib/scratch-file';
import { planForWindow, type SnapshotPlanEntry } from '@/lib/snapshot-plan';
import { savedNameStart } from '@/lib/video-sync';
import { isSameShown, nameEnding, type Shown } from './as-shown';
import type { Clip } from './clips';
import {
  encodeVideo,
  isWebCodecsSupported,
  type OverlaySnapshot,
} from './encode-video';
import { COPY_MS, saveFailed, startHandOver } from './save-file';
import type { OverlaySize } from './score-overlay';
import type { VideoMatch } from './use-video-match';

type Capture = (
  plan: readonly SnapshotPlanEntry[],
  onProgress: (ratio: number) => void,
  signal: AbortSignal
) => Promise<OverlaySnapshot[]>;

// Overlay capture is the short first phase; encoding dominates.
const CAPTURE_SHARE = 0.1;

type SaveJob = {
  /** What's being saved, to follow "Saving". */
  what: string;
  /** The clip being made; null for the match. */
  clipId: string | null;
  /** How much of all of it is done (0–1). */
  ratio: number;
  isStopping?: boolean;
};

type MadeMatch = {
  look: string;
  shown: Shown;
  blob: Blob;
  scratch: ScratchFile | null;
};

/** Once the browser has surely copied it to the downloads. */
const removeLater = ({ scratch }: MadeMatch) => {
  if (scratch) setTimeout(() => void scratch.remove(), COPY_MS);
};

type VideoExportOptions = {
  matchId: string;
  file: File;
  match: VideoMatch;
  scoreSize: OverlaySize;
  capture: Capture;
  beforeExport: () => void;
};

/** Makes videos of the match or its clips, one save at a time. */
export function useVideoExport({
  matchId,
  file,
  match,
  scoreSize,
  capture,
  beforeExport,
}: VideoExportOptions) {
  /** Set from the start of a save until all of it is handed over. */
  const [job, setJob] = useState<SaveJob | null>(null);
  const running = useRef<AbortController | null>(null);
  /** The match as last made: it takes minutes, so asking for it again hands
   *  it over again. */
  const made = useRef<MadeMatch | null>(null);
  const nameStart = savedNameStart(matchId, file);

  // Off the page, nobody is waiting for it.
  useEffect(
    () => () => {
      running.current?.abort();
      if (made.current) removeLater(made.current);
    },
    []
  );

  const save = async (
    work: (signal: AbortSignal, show: (job: SaveJob) => void) => Promise<void>
  ) => {
    beforeExport();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    try {
      await work(signal, (next) => {
        if (!signal.aborted) setJob(next);
      });
    } catch (error: unknown) {
      if (!signal.aborted) saveFailed("Couldn't save the video", error);
    } finally {
      setJob(null);
    }
  };

  const make = async (
    { scores, tracked, withSound }: Shown,
    options: Pick<Parameters<typeof encodeVideo>[2], 'parts' | 'scratch'>,
    signal: AbortSignal,
    onProgress: (ratio: number) => void
  ): Promise<Blob> => {
    const overlays = await capture(
      scores ?? [],
      (ratio) => onProgress(ratio * CAPTURE_SHARE),
      signal
    );
    try {
      return await encodeVideo(file, overlays, {
        ...options,
        tracked,
        withSound,
        onProgress: (ratio) =>
          onProgress(CAPTURE_SHARE + ratio * (1 - CAPTURE_SHARE)),
        signal,
      });
    } finally {
      for (const { bitmap } of overlays) bitmap.close();
    }
  };

  /** The whole video, as the player shows it. */
  const saveMatch = (shown: Shown) =>
    save(async (signal, show) => {
      const showAt = (ratio: number) =>
        show({ what: 'the match', clipId: null, ratio });
      // All that decides how the score looks.
      const look = JSON.stringify([
        scoreSize,
        match.theme.manifest.id,
        match.themeProps,
      ]);
      let video = made.current;
      if (video?.look !== look || !isSameShown(video.shown, shown)) {
        showAt(0);
        if (video) removeLater(video);
        made.current = null;
        const scratch = await openScratchFile();
        try {
          const { parts } = shown;
          const blob = await make(shown, { parts, scratch }, signal, showAt);
          signal.throwIfAborted();
          video = { look, shown, blob, scratch };
          made.current = video;
        } catch (error: unknown) {
          await scratch?.remove();
          throw error;
        }
      }
      showAt(1);
      const what = shown.parts ? 'rallies' : 'match';
      const name = `${nameStart}-${what}${nameEnding(shown)}.mp4`;
      const handOver = startHandOver(1);
      await handOver.add(video.blob, name, signal);
      await handOver.finish('The match is ready');
    });

  /** Each as a video of its own, as the player shows it. One that can't be
   *  made doesn't keep back the others. */
  const saveClips = (clips: readonly Clip[], shown: Shown) =>
    save(async (signal, show) => {
      const count = clips.length;
      const errors: unknown[] = [];
      const names = new Set<string>();
      const handOver = startHandOver(count);
      for (const [nth, clip] of clips.entries()) {
        const what = count > 1 ? `clip ${nth + 1} of ${count}` : 'the clip';
        const showAt = (ratio: number) =>
          show({ what, clipId: clip.id, ratio: (nth + ratio) / count });
        const at = formatClockMs(clip.startMs).replace(':', 'm');
        const kind = clip.kind === 'manual' ? 'clip' : clip.kind;
        const name = `${nameStart}-${kind}-${at}s`;
        // Two added near the start of the video both begin at 0:00.
        const number = names.has(name) ? `-${nth + 1}` : '';
        names.add(name);
        const [startSec, endSec] = [clip.startMs / 1000, clip.endMs / 1000];
        const scores =
          shown.scores && planForWindow(shown.scores, startSec, endSec);
        showAt(0);
        try {
          const blob = await make(
            { ...shown, scores },
            { parts: [clip] },
            signal,
            showAt
          );
          await handOver.add(
            blob,
            `${name}${number}${nameEnding(shown)}.mp4`,
            signal
          );
        } catch (error: unknown) {
          if (signal.aborted || count === 1) throw error;
          errors.push(error);
        }
      }
      if (errors.length > 0) {
        saveFailed(
          `Couldn't save ${errors.length} of ${count} clips`,
          errors[0]
        );
      }
      const ready = count - errors.length;
      if (ready > 0) {
        await handOver.finish(
          ready === 1 ? '1 clip is ready' : `${ready} clips are ready`
        );
      }
    });

  return {
    isSupported: isWebCodecsSupported(),
    job,
    saveMatch,
    saveClips,
    cancel: () => {
      running.current?.abort();
      // It first finishes what it's decoding: seconds, in some videos.
      setJob((current) => current && { ...current, isStopping: true });
    },
  };
}

export type VideoExport = ReturnType<typeof useVideoExport>;
