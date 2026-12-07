import { type SyntheticEvent, useState } from 'react';

type VideoEvent = SyntheticEvent<HTMLVideoElement>;

/** The operator's video element: playhead, duration, native size, and the
 *  props that keep them in sync. */
export function usePlayback() {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isPlaying, setIsPlaying] = useState(false);

  const syncTime = (e: VideoEvent) =>
    setCurrentMs(e.currentTarget.currentTime * 1000);

  const videoProps = {
    ref: setVideo,
    onTimeUpdate: syncTime,
    onSeeked: syncTime,
    onLoadedMetadata: (e: VideoEvent) => {
      const v = e.currentTarget;
      setDurationMs((v.duration || 0) * 1000);
      setSize({ width: v.videoWidth, height: v.videoHeight });
    },
    onPlay: () => setIsPlaying(true),
    onPause: () => setIsPlaying(false),
  };

  const seek = (ms: number) => {
    if (!video) return;
    video.currentTime = ms / 1000;
    setCurrentMs(ms);
  };

  const toggle = () => {
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  /** Exact playhead, read from the element rather than the last timeupdate. */
  const playheadMs = () => (video ? video.currentTime * 1000 : currentMs);

  return {
    videoProps,
    currentMs,
    durationMs,
    size,
    isPlaying,
    seek,
    toggle,
    playheadMs,
    pause: () => video?.pause(),
  };
}
