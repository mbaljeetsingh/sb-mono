import { ThemeFrame } from '@/features/theme-gallery/theme-frame';
import { useBroadcast } from '@/features/broadcast/use-broadcast';
import { useElementSize } from '@/hooks/use-element-size';

/** What OBS shows now: the match's overlay theme, live, scaled down. */
export function OverlayPreview({ matchId }: { matchId: string }) {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const { entry, props, loaded } = useBroadcast(matchId, 'overlay');
  return (
    <div
      ref={ref}
      role="img"
      aria-label="What OBS shows now"
      className="aspect-video w-full overflow-hidden rounded-xl bg-muted"
    >
      {width > 0 && loaded && (
        <ThemeFrame entry={entry} props={props} width={width} />
      )}
    </div>
  );
}
