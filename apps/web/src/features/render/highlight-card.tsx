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
        'overflow-hidden rounded-lg border bg-surface transition-opacity',
        isSelected ? 'border-primary/55' : 'border-border opacity-55'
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
            'absolute top-2 left-2 inline-flex h-5 items-center rounded-md border px-2 text-[10px] font-bold tracking-wider uppercase',
            kind.chipClass
          )}
        >
          {kind.label}
        </span>
        <span className="absolute right-2 bottom-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-white">
          {formatClockMs(card.endMs - card.startMs)}
        </span>
      </button>
      <div className="p-3">
        <div className="text-sm font-semibold">{card.title}</div>
        <div className="mt-0.5 text-xs text-fg-muted">{card.meta}</div>
        <div className="mt-2.5 flex items-center justify-between gap-2">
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
