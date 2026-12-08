import { cn } from 'cn';
import type { MouseEvent } from 'react';
import { clipKindMeta, formatClockMs } from '@/lib/highlight-clips';
import type { AnchorMap } from '@/lib/render-sync';
import type { ClipCard } from './clip-cards';
import type { Highlights } from './use-highlights';
import type { Playback } from './use-playback';

type HighlightTimelineProps = {
  playback: Playback;
  anchors: AnchorMap;
  /** Null outside the highlight reel: no clip bands. */
  highlights: Highlights | null;
  onPreview: (card: ClipCard) => void;
};

const LEGEND = Object.values(clipKindMeta);

// What the native controls can't show: per-game sync ticks, clip bands and
// the playhead. Not a slider role on purpose — it isn't keyboard operable, and
// the native controls already seek from the keyboard.
export function HighlightTimeline({
  playback,
  anchors,
  highlights,
  onPreview,
}: HighlightTimelineProps) {
  const { durationMs } = playback;
  const pct = (ms: number) =>
    `${durationMs > 0 ? Math.min(100, Math.max(0, (ms / durationMs) * 100)) : 0}%`;

  const onTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (e.clientX - rect.left) / rect.width)
    );
    if (durationMs > 0) playback.seek(ratio * durationMs);
  };

  return (
    <div>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- native controls seek from the keyboard */}
      <div className="relative h-12 cursor-pointer" onClick={onTrackClick}>
        {Object.entries(anchors).map(([game, anchor]) => (
          <span
            key={game}
            className="pointer-events-none absolute top-0 h-12 border-l border-border-strong pl-1 text-[10px] font-medium text-fg-subtle"
            style={{ left: pct(anchor.videoMs) }}
          >
            G{Number(game) + 1}
          </span>
        ))}
        <span className="pointer-events-none absolute inset-x-0 top-6 h-4 rounded-full bg-secondary" />
        {highlights?.cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-label={`Jump to clip at ${formatClockMs(card.startMs)}`}
            className={cn(
              'absolute top-6 h-4 rounded-[3px] transition-opacity',
              clipKindMeta[card.kind].bandClass,
              !highlights.isSelected(card.id) && 'opacity-35',
              card.id === highlights.activeId && 'ring-2 ring-foreground/50'
            )}
            // Clips are seconds long on a long track; keep them tappable.
            style={{
              left: pct(card.startMs),
              width: `max(8px, calc(${pct(card.endMs)} - ${pct(card.startMs)}))`,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onPreview(card);
            }}
          />
        ))}
        <span
          className="pointer-events-none absolute top-2 h-10 w-0.5 rounded-full bg-foreground"
          style={{ left: pct(playback.currentMs) }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-fg-subtle tabular-nums">
        <span>0:00</span>
        {highlights && (
          <div className="hidden items-center gap-3.5 sm:flex">
            {LEGEND.map((item) => (
              <span key={item.label} className="flex items-center gap-1.5">
                <span className={cn('size-2 rounded-full', item.bandClass)} />
                {item.label}
              </span>
            ))}
          </div>
        )}
        <span>{formatClockMs(durationMs)}</span>
      </div>
    </div>
  );
}
