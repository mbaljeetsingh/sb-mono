import { cn } from 'cn';
import type { MouseEvent } from 'react';
import { clipKindMeta, formatClockMs } from '@/lib/highlight-clips';
import type { AnchorMap } from '@/lib/render-sync';
import type { ClipCard } from './clip-cards';

type HighlightTimelineProps = {
  durationMs: number;
  currentMs: number;
  anchors: AnchorMap;
  /** Clip bands; empty outside the highlight reel. */
  cards: readonly ClipCard[];
  isSelected: (id: string) => boolean;
  activeId: string | null;
  onSeek: (ms: number) => void;
  onSelect: (card: ClipCard) => void;
};

const LEGEND = Object.values(clipKindMeta);

/**
 * What the native controls can't show: per-game sync ticks, clip bands and
 * the playhead. Click seeks. Not a slider role on purpose — it isn't keyboard
 * operable, and the native controls already seek from the keyboard.
 */
export function HighlightTimeline({
  durationMs,
  currentMs,
  anchors,
  cards,
  isSelected,
  activeId,
  onSeek,
  onSelect,
}: HighlightTimelineProps) {
  const pct = (ms: number) =>
    durationMs > 0
      ? `${Math.min(100, Math.max(0, (ms / durationMs) * 100))}%`
      : '0%';

  const onTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    onSeek(Math.min(1, Math.max(0, ratio)) * durationMs);
  };

  return (
    <div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: native controls seek from the keyboard */}
      <div className="relative h-12 cursor-pointer" onClick={onTrackClick}>
        {Object.entries(anchors).map(([game, anchor]) => (
          <span
            key={game}
            className="pointer-events-none absolute top-0 h-12 border-l border-border-strong pl-1 font-mono text-[9px] text-fg-subtle"
            style={{ left: pct(anchor.videoMs) }}
          >
            G{Number(game) + 1}
          </span>
        ))}
        <span className="pointer-events-none absolute inset-x-0 top-6 h-4 rounded bg-surface-2" />
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-label={`Jump to clip at ${formatClockMs(card.startMs)}`}
            className={cn(
              'absolute top-6 h-4 rounded-[3px] transition-opacity',
              clipKindMeta[card.kind].bandClass,
              !isSelected(card.id) && 'opacity-35',
              card.id === activeId && 'ring-2 ring-foreground/50'
            )}
            // Clips are seconds long on a long track; keep them tappable.
            style={{
              left: pct(card.startMs),
              width: `max(8px, calc(${pct(card.endMs)} - ${pct(card.startMs)}))`,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(card);
            }}
          />
        ))}
        <span
          className="pointer-events-none absolute top-2 h-10 w-0.5 rounded-full bg-foreground"
          style={{ left: pct(currentMs) }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-fg-subtle">
        <span>0:00</span>
        {cards.length > 0 && (
          <div className="hidden items-center gap-3.5 font-sans sm:flex">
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
