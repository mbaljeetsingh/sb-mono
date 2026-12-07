import { ThemeFrame } from '@/features/theme-gallery/theme-frame';
import { useBroadcast } from '@/features/broadcast/use-broadcast';
import { useElementSize } from '@/hooks/use-element-size';

/** What OBS shows now: the match's overlay theme, live, scaled down. */
export function OverlayPreview({ matchId }: { matchId: string }) {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const { entry, props, loaded } = useBroadcast(matchId, 'overlay');
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-card-foreground">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold">Stream overlay</h2>
        <span className="text-sm text-muted-foreground">
          What OBS shows now
        </span>
      </header>
      <div ref={ref} className="aspect-video w-full overflow-hidden rounded-xl">
        {width > 0 && loaded && (
          <ThemeFrame entry={entry} props={props} width={width} />
        )}
      </div>
    </section>
  );
}
