import { cn } from 'cn';
import { Check, Download, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { clipKindMeta, formatClockMs } from '@/lib/highlight-clips';
import type { ClipCard } from './clip-cards';
import type { Highlights } from './use-highlights';
import type { RenderExport } from './use-render-export';

type HighlightCardProps = {
  card: ClipCard;
  thumbnail: string | null;
  highlights: Highlights;
  exporter: RenderExport;
  withScore: boolean;
  onPreview: () => void;
};

export function HighlightCard({
  card,
  thumbnail,
  highlights,
  exporter,
  withScore,
  onPreview,
}: HighlightCardProps) {
  const kind = clipKindMeta[card.kind];
  const isSelected = highlights.isSelected(card.id);
  const { job, isSupported } = exporter;
  const isBusy = !isSupported || job !== null;
  return (
    <div
      className={cn(
        'overflow-hidden rounded-3xl border-2 bg-card transition-opacity',
        isSelected ? 'border-primary/60' : 'border-transparent opacity-60'
      )}
    >
      <button
        type="button"
        aria-label={`Preview ${card.title}`}
        className="relative block aspect-video w-full bg-black/60"
        onClick={onPreview}
      >
        {thumbnail && (
          <img
            src={thumbnail}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <span
          className={cn(
            'absolute top-2.5 left-2.5 inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold',
            kind.chipClass
          )}
        >
          {kind.label}
        </span>
        <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/65 px-2 py-0.5 text-xs font-medium text-white tabular-nums">
          {formatClockMs(card.endMs - card.startMs)}
        </span>
      </button>
      <div className="p-4">
        <div className="text-[15px] font-semibold">{card.title}</div>
        <div className="mt-0.5 text-sm text-fg-muted">{card.meta}</div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onPreview}>
            <Play />
            Preview
          </Button>
          <div className="flex items-center gap-1.5">
            {card.kind === 'manual' && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Remove clip"
                disabled={isBusy}
                onClick={() => highlights.remove(card.id)}
              >
                <X />
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void exporter.renderClip(card, withScore)}
            >
              <Download />
              Download
            </Button>
            <Button
              variant={isSelected ? 'default' : 'outline'}
              size="icon-sm"
              aria-label="Include in selection"
              aria-pressed={isSelected}
              onClick={() => highlights.toggle(card.id)}
            >
              {isSelected && <Check />}
            </Button>
          </div>
        </div>
        {job?.target === card.id && (
          <Progress
            aria-label="Export progress"
            value={job.ratio * 100}
            className="mt-2"
          />
        )}
      </div>
    </div>
  );
}
