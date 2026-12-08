import type { ThemeSurface } from '@sb/themes-react';
import { ThemeFrame } from '@/features/theme-gallery/theme-frame';
import { useBroadcast } from '@/features/broadcast/use-broadcast';
import { useElementSize } from '@/hooks/use-element-size';

/** What the TV or OBS shows now: the match's theme, live, scaled down. */
export function LivePreview({
  matchId,
  surface,
}: {
  matchId: string;
  surface: ThemeSurface;
}) {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const { entry, props, loaded } = useBroadcast(matchId, surface);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={
        surface === 'overlay' ? 'What OBS shows now' : 'What the TV shows now'
      }
      className="aspect-video w-full overflow-hidden rounded-xl bg-muted"
    >
      {width > 0 && loaded && (
        <ThemeFrame entry={entry} props={props} width={width} />
      )}
    </div>
  );
}
