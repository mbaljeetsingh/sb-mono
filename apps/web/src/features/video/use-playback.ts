import {
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

type VideoEvent = SyntheticEvent<HTMLVideoElement>;

type PlaybackOptions = {
  url: string;
  isMuted: boolean;
  onMutedChange: (isMuted: boolean) => void;
};

/** What the video is doing, and the page's own controls for it. */
export function usePlayback({ url, isMuted, onMutedChange }: PlaybackOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Dragging asks for far more seeks than a phone can finish: while one is
  // running, only the last one asked for is kept.
  const queuedMs = useRef<number | null>(null);
  /** An iPhone shows black, wherever you seek, until the video has played.
   *  Without sound it may, so it's played for an instant first. */
  const [isPrimed, setIsPrimed] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  // Only once the element is on the page: React drops its events until then,
  // and a file on the device can have its length read before that. Let go of
  // on the way out, which frees the phone's decoder.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.src = url;
    return () => {
      video.removeAttribute('src');
      video.load();
    };
  }, [url]);

  const seek = useCallback((ms: number) => {
    const video = videoRef.current;
    if (!video) return;
    setCurrentMs(ms);
    queuedMs.current = video.seeking ? ms : null;
    if (!video.seeking) video.currentTime = ms / 1000;
  }, []);

  const play = useCallback(() => {
    // Refused without a tap, or cut off by a pause: the button still says so.
    videoRef.current?.play().catch(() => {});
  }, []);
  const pause = useCallback(() => videoRef.current?.pause(), []);

  const videoProps = {
    ref: videoRef,
    muted: isMuted || !isPrimed,
    onTimeUpdate: (e: VideoEvent) => {
      if (!e.currentTarget.seeking && queuedMs.current === null) {
        setCurrentMs(e.currentTarget.currentTime * 1000);
      }
    },
    onSeeking: () => setIsSeeking(true),
    onSeeked: (e: VideoEvent) => {
      setIsSeeking(false);
      const next = queuedMs.current;
      queuedMs.current = null;
      if (next === null) setCurrentMs(e.currentTarget.currentTime * 1000);
      else e.currentTarget.currentTime = next / 1000;
    },
    /** Resolves once the video can show a picture; to false if it never will. */
    onLoadedMetadata: async (e: VideoEvent) => {
      const video = e.currentTarget;
      // A picture this browser can't read, beside sound that it can, or a
      // recording cut off before its length was written: nothing to go by.
      const isUsable = video.videoWidth > 0 && Number.isFinite(video.duration);
      setHasFailed(!isUsable);
      if (!isUsable) return false;
      setSize({ width: video.videoWidth, height: video.videoHeight });
      // Low Power Mode refuses this too; then the first tap on Play shows it.
      await video.play().then(
        () => video.pause(),
        () => {}
      );
      setIsPrimed(true);
      setDurationMs(video.duration * 1000);
      return true;
    },
    onError: () => setHasFailed(true),
    onPlay: () => setIsPlaying(isPrimed),
    onPause: () => setIsPlaying(false),
  };

  /** The element's own clock, not the last (coarse) timeupdate. */
  const playheadMs = () =>
    queuedMs.current ??
    (videoRef.current ? videoRef.current.currentTime * 1000 : currentMs);

  return {
    videoRef,
    videoProps,
    currentMs,
    durationMs,
    size,
    isPlaying,
    isSeeking,
    isMuted,
    hasFailed,
    seek,
    seekBy: (ms: number) =>
      seek(Math.min(durationMs, Math.max(0, playheadMs() + ms))),
    play,
    pause,
    toggle: () => (isPlaying ? pause() : play()),
    toggleMuted: () => onMutedChange(!isMuted),
    playheadMs,
  };
}

export type Playback = ReturnType<typeof usePlayback>;
