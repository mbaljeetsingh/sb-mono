import { Loader2, Play } from 'lucide-react';
import { type RefObject, useRef } from 'react';
import { BallLayer } from '@/features/tracking/ball-layer';
import type { Tracked } from '@/features/tracking/draw-tracking';
import { useElementSize } from '@/hooks/use-element-size';
import { useIsPointerActive } from '@/hooks/use-is-pointer-active';
import type { VideoPoint } from '@/lib/played-points';
import { cn } from '@/lib/utils';
import {
  type BreaksSwitch,
  PlayerControls,
  type PlayerLayer,
} from './player-controls';
import { type OverlaySize, ScoreOverlay } from './score-overlay';
import { SeparateSound } from './separate-sound';
import { useFillScreen } from './use-fill-screen';
import type { Playback } from './use-playback';
import type { VideoMatch } from './use-video-match';
import { VideoTimeline } from './video-timeline';

type VideoPlayerProps = {
  ref: RefObject<HTMLDivElement | null>;
  playback: Playback;
  /** The video's sound, when it has to be played apart. */
  soundUrl: string | null;
  match: VideoMatch;
  /** The points in this video, in its order. */
  points: readonly VideoPoint[];
  current: VideoPoint | null;
  /** When in the match the score is from; null draws none. */
  scoreAtMs: number | null;
  scoreSize: OverlaySize;
  /** What tracking found; null draws nothing. */
  tracked: Tracked | null;
  isLiningUp: boolean;
  /** What can be drawn on the picture. */
  layers: readonly PlayerLayer[];
  breaks: BreaksSwitch | null;
  onReady: (durationMs: number) => void;
  /** Keeps the moment being watched as a clip. */
  onClip: () => void;
};

/** The picked video with the score drawn on it, and its own controls: an
 *  iPhone's full screen would show the bare video, without the score. */
export function VideoPlayer({
  ref,
  playback,
  soundUrl,
  match,
  points,
  current,
  scoreAtMs,
  scoreSize,
  tracked,
  isLiningUp,
  layers,
  breaks,
  onReady,
  onClip,
}: VideoPlayerProps) {
  const picture = useElementSize<HTMLDivElement>();
  const { isFilled, isPageFilled, toggle: toggleFill } = useFillScreen(ref);
  const isPointerActive = useIsPointerActive();
  const { videoProps, size, isPlaying, isSeeking, durationMs } = playback;
  const isShowingControls = !isFilled || !isPlaying || isPointerActive;
  // The tap that brings the controls back shouldn't also pause.
  const wasShowingControls = useRef(true);
  const ratio = size.height > 0 ? size.width / size.height : 16 / 9;

  return (
    <div
      ref={ref}
      data-page-filled={isPageFilled || undefined}
      className={cn(
        'flex min-w-0 scroll-mt-4 flex-col',
        isFilled &&
          'dark fixed inset-0 z-50 touch-none justify-center bg-black text-foreground',
        !isShowingControls && 'cursor-none [&_button]:cursor-none'
      )}
    >
      <div
        className={cn(
          'flex justify-center overflow-hidden bg-black',
          !isFilled && 'rounded-2xl'
        )}
      >
        {/* Exactly the picture, whatever its shape: the score is placed on
            it, not on the black beside it. Don't clip it: iOS then keeps the
            video at its first size when this grows to the full screen. */}
        <div
          ref={picture.ref}
          className={cn(
            'relative [--max-height:70dvh]',
            // The question under it stays in sight, however tall the video.
            isLiningUp && 'max-lg:portrait:[--max-height:40dvh]',
            isFilled && '[--max-height:100dvh]!'
          )}
          style={{
            aspectRatio: ratio,
            width: `min(100%, calc(var(--max-height) * ${ratio}))`,
          }}
        >
          <video
            {...videoProps}
            onLoadedMetadata={(e) => {
              const lengthMs = (e.currentTarget.duration || 0) * 1000;
              void videoProps
                .onLoadedMetadata(e)
                .then((isReady) => isReady && onReady(lengthMs));
            }}
            playsInline
            preload="auto"
            className="absolute inset-0 size-full"
          />
          {soundUrl && <SeparateSound url={soundUrl} playback={playback} />}
          {tracked && (
            <BallLayer
              videoRef={playback.videoRef}
              tracked={tracked}
              width={picture.width}
              height={picture.height}
            />
          )}
          {scoreAtMs !== null && (
            <ScoreOverlay
              match={match}
              atMs={scoreAtMs}
              width={picture.width}
              height={picture.height}
              size={scoreSize}
            />
          )}
          {playback.hasFailed ? (
            <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">
              This browser can’t play this video. Try another browser, or save
              the video as an MP4 (H.264) first.
            </p>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="absolute inset-0 flex items-center justify-center"
              onPointerDown={() => {
                wasShowingControls.current = isShowingControls;
              }}
              onClick={() => {
                if (!isPlaying || wasShowingControls.current) playback.toggle();
              }}
            >
              {!isPlaying && durationMs > 0 && (
                <span className="flex size-16 items-center justify-center rounded-full bg-black/60 text-white">
                  <Play className="size-7 fill-current" />
                </span>
              )}
              {/* Only when it takes long enough to wonder. */}
              {isSeeking && (
                <span className="absolute animate-in delay-400 fill-mode-backwards fade-in">
                  <Loader2 className="size-20 animate-spin stroke-[1.5] text-white drop-shadow-md" />
                </span>
              )}
            </button>
          )}
        </div>
      </div>
      {/* Faded, never quite gone: iOS takes a tap that brings something back
          from nothing for a hover, and wouldn't play. */}
      <div
        className={cn(
          isFilled &&
            'absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-safe-or-4 pt-8 pb-safe-or-2 transition-opacity duration-300',
          !isShowingControls && 'pointer-events-none opacity-[0.01]'
        )}
      >
        <VideoTimeline playback={playback} />
        <PlayerControls
          playback={playback}
          points={points}
          current={current}
          isLiningUp={isLiningUp}
          layers={layers}
          breaks={breaks}
          isFilled={isFilled}
          onToggleFill={toggleFill}
          onClip={onClip}
        />
      </div>
    </div>
  );
}
