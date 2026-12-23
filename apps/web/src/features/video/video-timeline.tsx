import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from '@ui-sdk/react/slider';
import { formatClockMs } from '@/lib/played-points';
import type { Playback } from './use-playback';

/** How far the video is; dragging it goes somewhere else. */
export function VideoTimeline({ playback }: { playback: Playback }) {
  const { durationMs, currentMs, seek } = playback;
  return (
    <Slider
      value={Math.min(currentMs, durationMs)}
      min={0}
      max={Math.max(durationMs, 1)}
      step={1000}
      largeStep={10_000}
      disabled={durationMs === 0}
      format={formatClockMs}
      onValueChange={seek}
    >
      <SliderControl className="group flex h-11 w-full cursor-pointer touch-none items-center px-2">
        <SliderTrack className="relative h-1.5 w-full rounded-full bg-foreground/20">
          <SliderIndicator className="h-full rounded-full bg-primary" />
          <SliderThumb
            aria-label="Place in the video"
            className="size-4 rounded-full bg-primary ring-ring/50 transition-shadow group-hover:ring-4 has-[:focus-visible]:ring-4"
          />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );
}
