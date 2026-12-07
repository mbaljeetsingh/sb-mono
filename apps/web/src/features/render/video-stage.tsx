import { cn } from 'cn';
import { type ComponentProps, type PointerEvent, useState } from 'react';
import { useElementSize } from '@/hooks/use-element-size';
import { type OverlaySize, ScoreOverlay } from './score-overlay';
import type { ReplayMatch } from './use-replay-match';

const CONTROLS_ZONE_PX = 90;

type VideoStageProps = {
  url: string;
  videoProps: ComponentProps<'video'>;
  match: ReplayMatch;
  atMs: number | null;
  size: OverlaySize;
};

/** The operator's video with the score overlay on top. The overlay fades
 *  while a mouse is over the native control bar it would otherwise cover. */
export function VideoStage({
  url,
  videoProps,
  match,
  atMs,
  size,
}: VideoStageProps) {
  const stage = useElementSize<HTMLDivElement>();
  const [isOverControls, setIsOverControls] = useState(false);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const zone = Math.min(CONTROLS_ZONE_PX, rect.height * 0.25);
    setIsOverControls(rect.bottom - e.clientY < zone);
  };

  return (
    <div
      ref={stage.ref}
      className="relative aspect-video w-full overflow-hidden rounded-lg bg-black"
      onPointerMove={onPointerMove}
      onPointerLeave={() => setIsOverControls(false)}
    >
      <video
        {...videoProps}
        src={url}
        controls
        playsInline
        className="absolute inset-0 size-full"
      />
      <div
        className={cn(
          'pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200',
          isOverControls && 'opacity-15'
        )}
      >
        <ScoreOverlay
          match={match}
          atMs={atMs}
          width={stage.width}
          height={stage.height}
          size={size}
        />
      </div>
    </div>
  );
}
