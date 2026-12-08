import { type SyntheticEvent, useRef, useState } from 'react';

type VideoEvent = SyntheticEvent<HTMLVideoElement>;

export function usePlayback() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isPlaying, setIsPlaying] = useState(false);

  const syncTime = (e: VideoEvent) =>
    setCurrentMs(e.currentTarget.currentTime * 1000);

  const videoProps = {
    ref: videoRef,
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
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = ms / 1000;
    setCurrentMs(ms);
  };

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  // The element's own clock, not the last (coarse) timeupdate.
  const playheadMs = () =>
    videoRef.current ? videoRef.current.currentTime * 1000 : currentMs;

  return {
    videoProps,
    currentMs,
    durationMs,
    size,
    isPlaying,
    seek,
    toggle,
    playheadMs,
    pause: () => videoRef.current?.pause(),
  };
}

export type Playback = ReturnType<typeof usePlayback>;
