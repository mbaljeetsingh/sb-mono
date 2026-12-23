import { useEffect, useRef } from 'react';
import type { Playback } from './use-playback';

/** This close, nobody hears a racket hit too late. */
const CLOSE_SEC = 0.03;
/** Any faster or slower, and the catching up is heard itself. */
const MAX_SPEED_CHANGE = 0.2;

/** The sound of a video that has to play without it (lib/split-video.ts). */
export function SeparateSound({
  url,
  playback,
}: {
  url: string;
  playback: Playback;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const { videoRef, isMuted } = playback;
  const isRunning = playback.isPlaying && !playback.isSeeking;

  useEffect(() => {
    const sound = ref.current;
    if (!isRunning || !sound || !videoRef.current) return;
    sound.currentTime = videoRef.current.currentTime;
    // Refused without a tap, or cut off by a pause: the video goes on.
    sound.play().catch(() => {});
    return () => sound.pause();
  }, [isRunning, videoRef]);

  /** It starts after the picture, on a busy device by quite a bit. */
  const catchUp = () => {
    const sound = ref.current;
    if (!sound || !videoRef.current) return;
    const lateSec = videoRef.current.currentTime - sound.currentTime;
    const change = Math.min(Math.abs(lateSec), MAX_SPEED_CHANGE);
    sound.playbackRate =
      change < CLOSE_SEC ? 1 : 1 + Math.sign(lateSec) * change;
  };

  /** The keyboard's media keys, or a headset's, know the sound alone. */
  const onOwn = () => {
    const sound = ref.current;
    if (!sound || sound.ended) return;
    if (isRunning && sound.paused) playback.pause();
    if (!isRunning && !sound.paused) playback.play();
  };

  return (
    <audio
      ref={ref}
      src={url}
      muted={isMuted}
      preload="auto"
      onTimeUpdate={catchUp}
      onPause={onOwn}
      onPlay={onOwn}
    />
  );
}
