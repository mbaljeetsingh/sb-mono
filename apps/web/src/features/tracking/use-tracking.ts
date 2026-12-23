import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { TRACKING_DOWNLOAD } from '@/data/tracking-files';
import type { VideoPoint } from '@/lib/played-points';
import { useAuthStore } from '@/stores/auth';
import type {
  Track,
  TrackerReply,
  TrackerRequest,
} from './ball-tracker.worker';
import {
  isOverlapping,
  isSameStretch,
  playStretches,
  type Stretch,
  stretchesLeft,
} from './play-stretches';
import { useKeptTracks } from './use-kept-tracks';
import { useTrackingFiles } from './use-tracking-files';

/** For admins (data/tracking-files.ts), with a graphics chip to run it on: a
 *  browser can have WebGPU without one, as in an iPhone simulator. */
function useCanTrack(): boolean {
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  const [hasChip, setHasChip] = useState(false);
  useEffect(() => {
    if (!navigator.gpu) return;
    let isGone = false;
    navigator.gpu.requestAdapter().then(
      (adapter) => {
        if (!isGone) setHasChip(adapter !== null);
      },
      (error: unknown) => console.warn('[tracking]', error)
    );
    return () => {
      isGone = true;
    };
  }, []);
  return isAdmin && hasChip;
}

/** This many points filmed with a moving camera, and none without: the rest
 *  will be the same. */
const ENOUGH_TO_TELL = 2;

const noteOn = (now: { isDownloading: boolean; isCameraMoving: boolean }) =>
  now.isDownloading
    ? `Downloading what tracking needs (${TRACKING_DOWNLOAD}), once on this device.`
    : now.isCameraMoving
      ? 'Tracking needs a camera that stays still, like a phone on a tripod. In this video it moves.'
      : null;

type TrackingOptions = {
  /** Switched on, for the browsers that can do it. */
  isWanted: boolean;
  /** Has to stay the same function: a new one starts the tracker over. */
  onChange: (isWanted: boolean) => void;
  file: Blob;
  /** Tells this video from others. */
  fileKey: string;
  /** The points in the video, in its order. */
  points: readonly VideoPoint[];
  durationMs: number;
  currentMs: number;
  /** Leaves the device's power to something else for now. */
  isPaused: boolean;
};

/**
 * Finds the ball in the played parts of the video, on this device, while it's
 * switched on: first what is being watched, then the rest.
 */
export function useTracking({
  isWanted,
  onChange,
  file,
  fileKey,
  points,
  durationMs,
  currentMs,
  isPaused,
}: TrackingOptions) {
  const canTrack = useCanTrack();
  const isOn = isWanted && canTrack;
  const { tracks, add, forget } = useKeptTracks(canTrack ? fileKey : null);
  /** The stretch being tracked, as far as it got. */
  const [working, setWorking] = useState<Track | null>(null);
  const tracker = useRef<{ worker: Worker; asked: Stretch[] } | null>(null);

  const stretches = useMemo(
    () => playStretches(points, durationMs),
    [points, durationMs]
  );
  const tracked = (tracks ?? []).map(({ stretch }) => stretch);
  const left = stretchesLeft(stretches, tracked, currentMs);
  const [next] = left;
  const isCameraMoving =
    tracks !== null &&
    tracks.length >= ENOUGH_TO_TELL &&
    tracks.every((track) => track.isCameraMoving);
  const isNeeded =
    isOn && !isCameraMoving && tracks !== null && left.length > 0;
  const switchOff = useCallback(() => onChange(false), [onChange]);
  const { files, isMissing, percent } = useTrackingFiles({
    canTrack,
    isNeeded,
    onFail: switchOff,
  });
  const isRunning = isNeeded && !isPaused && files !== null;

  // There only while it has something to do: it holds a video decoder and a
  // good part of the graphics chip.
  useEffect(() => {
    if (!isRunning) return;
    const worker = new Worker(
      new URL('./ball-tracker.worker.ts', import.meta.url),
      { type: 'module' }
    );
    tracker.current = { worker, asked: [] };
    const fail = (reason: string) => {
      console.warn('[tracking]', reason);
      toast.error("Couldn't track this video", {
        description:
          'Try again, or use Chrome on a computer with a recent graphics chip.',
      });
      switchOff();
    };
    worker.onerror = ({ message }) => fail(message);
    worker.onmessage = ({ data }: MessageEvent<TrackerReply>) => {
      if (data.kind === 'failed') return fail(data.message);
      setWorking(data.isDone ? null : data.track);
      if (data.isDone) add(data.track);
    };
    return () => {
      worker.terminate();
      tracker.current = null;
      setWorking(null);
    };
  }, [isRunning, add, switchOff]);

  useEffect(() => {
    // The tracker is started by the effect above, which goes first.
    if (!isRunning || !next || !tracker.current) return;
    const { worker, asked } = tracker.current;
    // On it already, or it's the one after: starting over would lose what the
    // tracker has.
    const coming = stretchesLeft(asked, tracked, 0).slice(0, 2);
    if (coming.some((stretch) => isSameStretch(stretch, next))) return;
    tracker.current.asked = left;
    worker.postMessage({
      file,
      trackingFiles: files,
      stretches: left,
    } satisfies TrackerRequest);
  }, [isRunning, file, files, next, left, tracked]);

  const flights = useMemo(
    () =>
      [...(tracks ?? []), ...(working ? [working] : [])].flatMap(
        (track) => track.flights
      ),
    [tracks, working]
  );
  const isWatchingNext =
    next !== undefined &&
    next.startMs <= currentMs + 1_000 &&
    next.endMs >= currentMs;

  return {
    /** What to draw; null while it's off, or can't be done. */
    flights: isOn && !isCameraMoving ? flights : null,
    /** Is some of it still to be found in this part of the video? */
    isMissingIn: (part: Stretch): boolean =>
      isOn &&
      !isCameraMoving &&
      left.some((stretch) => isOverlapping(stretch, part)),
    /** Its switch in the player; null where it can't be done. */
    layer: canTrack
      ? {
          label: 'Tracking',
          isOn,
          onChange: (isOnNow: boolean) => {
            // Asked again, perhaps at another part of the video: looks again.
            if (isOnNow && isCameraMoving) forget();
            onChange(isOnNow);
          },
          downloadSize:
            isMissing && !isOn && left.length > 0 ? TRACKING_DOWNLOAD : null,
          isWaiting:
            percent !== null ||
            (isRunning &&
              isWatchingNext &&
              !(working && isSameStretch(working.stretch, next))),
          progress: !isNeeded
            ? null
            : percent !== null
              ? `${percent}%`
              : `${stretches.length - left.length}/${stretches.length}`,
          note: noteOn({
            isDownloading: percent !== null,
            isCameraMoving: isOn && isCameraMoving,
          }),
        }
      : null,
  };
}
