import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import type { VideoPoint } from '@/lib/played-points';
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

/** Needs the model (vite.config.ts) and a graphics chip to run it on: a
 *  browser can have WebGPU without one, as in an iPhone simulator. */
function useCanTrack(): boolean {
  const [canTrack, setCanTrack] = useState(false);
  useEffect(() => {
    if (!__TRACKING_URL__ || !navigator.gpu) return;
    let isGone = false;
    navigator.gpu.requestAdapter().then(
      (adapter) => {
        if (!isGone) setCanTrack(adapter !== null);
      },
      (error: unknown) => console.warn('[tracking]', error)
    );
    return () => {
      isGone = true;
    };
  }, []);
  return canTrack;
}

/** This many points filmed with a moving camera, and none without: the rest
 *  will be the same. */
const ENOUGH_TO_TELL = 2;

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
  const [worker, setWorker] = useState<Worker | null>(null);
  const asked = useRef<{ of: Worker; stretches: Stretch[] } | null>(null);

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
  const isRunning =
    isOn && !isPaused && !isCameraMoving && tracks !== null && left.length > 0;

  // There only while it has something to do: it holds a video decoder and a
  // good part of the graphics chip.
  useEffect(() => {
    if (!__TRACKING_URL__ || !isRunning) return;
    let isGone = false;
    let started: Worker | null = null;
    const fail = (reason: string) => {
      console.warn('[tracking]', reason);
      toast.error("Couldn't track this video", {
        description:
          'Try again, or use Chrome on a computer with a recent graphics chip.',
      });
      onChange(false);
    };
    import('./ball-tracker').then(
      ({ startBallTracker }) => {
        if (isGone) return;
        started = startBallTracker();
        started.onerror = ({ message }) => fail(message);
        started.onmessage = ({ data }: MessageEvent<TrackerReply>) => {
          if (data.kind === 'failed') return fail(data.message);
          setWorking(data.isDone ? null : data.track);
          if (data.isDone) add(data.track);
        };
        setWorker(started);
      },
      (error: unknown) => fail(String(error))
    );
    return () => {
      isGone = true;
      started?.terminate();
      setWorker(null);
      setWorking(null);
    };
  }, [isRunning, add, onChange]);

  useEffect(() => {
    if (!worker || !next) return;
    // On it already, or it's the one after: starting over would lose what the
    // tracker has. A new one knows nothing of what the last was asked.
    const known = asked.current?.of === worker ? asked.current.stretches : [];
    const coming = stretchesLeft(known, tracked, 0).slice(0, 2);
    if (coming.some((stretch) => isSameStretch(stretch, next))) return;
    asked.current = { of: worker, stretches: left };
    worker.postMessage({
      file,
      baseUrl: __TRACKING_URL__,
      stretches: left,
    } satisfies TrackerRequest);
  }, [worker, file, next, left, tracked]);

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
          isWaiting:
            isRunning &&
            isWatchingNext &&
            !(working && isSameStretch(working.stretch, next)),
          progress:
            isOn && !isCameraMoving && left.length > 0
              ? `${stretches.length - left.length}/${stretches.length}`
              : null,
          note:
            isOn && isCameraMoving
              ? 'Tracking needs a camera that stays still, like a phone on a tripod. In this video it moves.'
              : null,
        }
      : null,
  };
}
