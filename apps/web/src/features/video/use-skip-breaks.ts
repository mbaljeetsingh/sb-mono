import { useEffect, useMemo } from 'react';
import {
  afterBreak,
  type Part,
  playedParts,
  stepInParts,
} from '@/lib/played-parts';
import type { VideoPoint } from '@/lib/played-points';
import type { BreaksSwitch } from './player-controls';
import type { Playback } from './use-playback';

type SkipBreaksOptions = {
  /** Null while there's no telling where the breaks are. */
  breaks: BreaksSwitch | null;
  points: readonly VideoPoint[];
  /** Kept by hand, they may be of a break. */
  clips: readonly Part[];
  playback: Playback;
};

/** Plays the points and the clips alone when asked to, jumping over what's
 *  between them. */
export function useSkipBreaks({
  breaks,
  points,
  clips,
  playback,
}: SkipBreaksOptions) {
  const isOn = breaks?.isSkipping ?? false;
  const parts = useMemo(() => {
    if (!isOn) return null;
    const ofPoints = points.map(({ videoStartMs, videoEndMs }) => ({
      startMs: videoStartMs,
      endMs: videoEndMs,
    }));
    return playedParts([...ofPoints, ...clips]);
  }, [isOn, points, clips]);

  const { isPlaying, isSeeking, currentMs, durationMs, seek } = playback;
  const nextMs =
    parts && isPlaying && !isSeeking ? afterBreak(parts, currentMs) : null;
  useEffect(() => {
    if (nextMs !== null) seek(nextMs);
  }, [nextMs, seek]);

  return {
    /** What is played; null is all of it. */
    parts,
    seekBy: (ms: number) => {
      if (!parts) return playback.seekBy(ms);
      const toMs = stepInParts(parts, playback.playheadMs(), ms);
      seek(Math.min(durationMs, toMs));
    },
  };
}
