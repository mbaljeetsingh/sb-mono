import { type ComponentProps, type ReactNode, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useRescuedFocus } from '@/hooks/use-rescued-focus';

type PointsPanelProps = {
  points: ReactNode;
  highlights: ReactNode;
  highlightCount: number;
};

/** Beside the player, and as tall: every point, or the highlights alone. */
export function PointsPanel({
  points,
  highlights,
  highlightCount,
}: PointsPanelProps) {
  const [isHighlights, setHighlights] = useState(false);
  const panel = useRescuedFocus<HTMLElement>();
  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label="Points and highlights"
      className="rounded-2xl bg-card text-card-foreground outline-none lg:relative"
    >
      <div className="flex flex-col lg:absolute lg:inset-0">
        <ToggleGroup
          aria-label="What to list"
          variant="outline"
          spacing={0}
          value={[isHighlights ? 'highlights' : 'points']}
          deselectable={false}
          onValueChange={([view]) => setHighlights(view === 'highlights')}
          className="w-full p-2"
        >
          <ToggleGroupItem value="points" className="h-10 flex-1 font-semibold">
            Points
          </ToggleGroupItem>
          <ToggleGroupItem
            value="highlights"
            className="h-10 flex-1 font-semibold"
          >
            Highlights
            {highlightCount > 0 && (
              <span className="font-normal text-muted-foreground tabular-nums">
                {highlightCount}
              </span>
            )}
          </ToggleGroupItem>
        </ToggleGroup>
        {isHighlights ? highlights : points}
      </div>
    </section>
  );
}

/** What scrolls in the panel. Positioned: its rows are measured from it. */
export function PanelList(props: Omit<ComponentProps<'div'>, 'className'>) {
  return (
    <div
      {...props}
      className="relative max-h-84 overflow-y-auto rounded-b-2xl px-2 pb-2 [scrollbar-width:thin] lg:max-h-none lg:min-h-0 lg:flex-1 lg:overscroll-contain"
    />
  );
}
