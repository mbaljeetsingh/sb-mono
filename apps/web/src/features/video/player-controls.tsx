import {
  Check,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  Scissors,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type ComponentProps, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { formatClockMs, type VideoPoint } from '@/lib/played-points';
import { cn } from '@/lib/utils';
import type { Playback } from './use-playback';

/** Further into a point than this, Previous goes back to its start. */
const REPLAY_AFTER_MS = 3_000;

/** Something drawn on the picture, with its own switch. */
export type PlayerLayer = {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** What switching it on downloads, the first time. */
  downloadSize?: string | null;
  /** On, but there's nothing to show yet. */
  isWaiting?: boolean;
  /** How far along it is, while it isn't all there. */
  progress?: string | null;
  /** Why there's nothing to show. */
  note?: string | null;
};

type PlayerControlsProps = {
  playback: Playback;
  points: readonly VideoPoint[];
  current: VideoPoint | null;
  /** Looking for the moment a point ends: small steps, and nothing to clip. */
  isLiningUp: boolean;
  layers: readonly PlayerLayer[];
  isFilled: boolean;
  onToggleFill: () => void;
  onClip: () => void;
};

/** The buttons under the timeline: one row, or two where that's too narrow. */
export function PlayerControls({
  playback,
  points,
  current,
  isLiningUp,
  layers,
  isFilled,
  onToggleFill,
  onClip,
}: PlayerControlsProps) {
  const { isPlaying, isMuted, currentMs, durationMs, seek } = playback;
  const hasPointButtons = !isLiningUp && points.length > 0;
  const next = points.find((p) => p.videoStartMs > currentMs + 100);
  const isIntoPoint =
    current !== null && currentMs - current.videoStartMs > REPLAY_AFTER_MS;
  const previous = isIntoPoint
    ? current
    : points.findLast((p) => p !== current && p.videoStartMs < currentMs);

  return (
    <div className="@container">
      <div className="flex flex-wrap items-center">
        <div className="order-last flex basis-full justify-evenly @2xl:order-none @2xl:basis-auto">
          {hasPointButtons && (
            <PlayerButton
              aria-label="Previous point"
              disabled={!previous}
              onClick={() => previous && seek(previous.videoStartMs)}
            >
              <SkipBack />
            </PlayerButton>
          )}
          <StepButton playback={playback} seconds={-10} />
          {isLiningUp && <StepButton playback={playback} seconds={-1} />}
          <PlayerButton
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={durationMs === 0}
            onClick={playback.toggle}
          >
            {isPlaying ? <Pause /> : <Play />}
          </PlayerButton>
          {isLiningUp && <StepButton playback={playback} seconds={1} />}
          <StepButton playback={playback} seconds={10} />
          {hasPointButtons && (
            <PlayerButton
              aria-label="Next point"
              disabled={!next}
              onClick={() => next && seek(next.videoStartMs)}
            >
              <SkipForward />
            </PlayerButton>
          )}
          {!isLiningUp && (
            <ClipButton
              className="@2xl:hidden"
              disabled={durationMs === 0}
              onClip={onClip}
            />
          )}
        </div>
        <span className="flex-1 px-1 text-sm whitespace-nowrap text-muted-foreground tabular-nums @2xl:px-2">
          {formatClockMs(currentMs)}
          <span className="hidden @md:inline">
            {' '}
            / {formatClockMs(durationMs)}
          </span>
        </span>
        <div className="flex gap-1">
          {layers.map((layer) => (
            <LayerSwitch key={layer.label} layer={layer} />
          ))}
        </div>
        {!isLiningUp && (
          <ClipButton
            className="hidden @2xl:inline-flex"
            disabled={durationMs === 0}
            onClip={onClip}
          />
        )}
        <PlayerButton
          aria-label={isMuted ? 'Sound on' : 'Sound off'}
          onClick={playback.toggleMuted}
        >
          {isMuted ? <VolumeX /> : <Volume2 />}
        </PlayerButton>
        <PlayerButton
          aria-label={isFilled ? 'Leave full screen' : 'Full screen'}
          onClick={onToggleFill}
        >
          {isFilled ? <Minimize /> : <Maximize />}
        </PlayerButton>
      </div>
      {layers.map(
        ({ label, note }) =>
          note && (
            <p key={label} role="status" className="px-1 pt-1 text-sm">
              {note}
            </p>
          )
      )}
    </div>
  );
}

function LayerSwitch({ layer }: { layer: PlayerLayer }) {
  const { label, isOn, onChange, downloadSize, isWaiting, progress } = layer;
  const detail = progress ?? downloadSize;
  return (
    <Toggle
      pressed={isOn}
      onPressedChange={onChange}
      className="h-10 text-muted-foreground aria-pressed:text-foreground"
    >
      {isWaiting && <Loader2 className="animate-spin" />}
      {label}
      {detail && (
        <span className="hidden font-normal text-muted-foreground tabular-nums @xs:inline">
          {detail}
        </span>
      )}
    </Toggle>
  );
}

function PlayerButton({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className={cn('size-11 [&_svg]:size-5', className)}
      {...props}
    />
  );
}

function StepButton({
  playback,
  seconds,
}: {
  playback: Playback;
  seconds: number;
}) {
  const length = Math.abs(seconds);
  return (
    <PlayerButton
      aria-label={`${seconds < 0 ? 'Back' : 'On'} ${length} second${length === 1 ? '' : 's'}`}
      className="tabular-nums"
      disabled={playback.durationMs === 0}
      onClick={() => playback.seekBy(seconds * 1000)}
    >
      {seconds < 0 ? '−' : '+'}
      {length}s
    </PlayerButton>
  );
}

/** Says so itself: a toast isn't seen over the full screen. */
function ClipButton({
  className,
  disabled,
  onClip,
}: {
  className: string;
  disabled: boolean;
  onClip: () => void;
}) {
  const [isAdded, setIsAdded] = useState(false);
  useEffect(() => {
    if (!isAdded) return;
    const timer = window.setTimeout(() => setIsAdded(false), 1500);
    return () => window.clearTimeout(timer);
  }, [isAdded]);
  return (
    <Button
      variant="ghost"
      className={cn('h-11 min-w-11 px-3', className)}
      title="Clip this"
      disabled={disabled}
      onClick={() => {
        onClip();
        setIsAdded(true);
      }}
    >
      {isAdded ? <Check /> : <Scissors />}
      <span className="sr-only @3xl:not-sr-only">
        {isAdded ? 'Added' : 'Clip this'}
      </span>
    </Button>
  );
}
