import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatClockMs } from '@/lib/highlight-clips';
import type { ClipCard } from './clip-cards';
import { UnsupportedNote } from './export-progress';
import { HighlightCard } from './highlight-card';
import { OptionToggle } from './option-toggle';
import type { useHighlights } from './use-highlights';
import type { useRenderExport } from './use-render-export';
import { useThumbnails } from './use-thumbnails';

type HighlightsPanelProps = {
  url: string;
  highlights: ReturnType<typeof useHighlights>;
  exporter: ReturnType<typeof useRenderExport>;
  teamNames: { a: string; b: string };
  onPreview: (card: ClipCard) => void;
};

/** Auto-picked and hand-marked clips, each exported as its own MP4 — with
 *  the score burned in, or clean for editing elsewhere. */
export function HighlightsPanel({
  url,
  highlights,
  exporter,
  teamNames,
  onPreview,
}: HighlightsPanelProps) {
  const [withScore, setWithScore] = useState(true);
  const { cards, selected, isSelected } = highlights;
  const thumbs = useThumbnails(cards);
  const { job, isSupported } = exporter;
  const totalMs = selected.reduce((sum, c) => sum + c.endMs - c.startMs, 0);
  const plural = selected.length === 1 ? '' : 's';

  return (
    <section className="space-y-3">
      {/* Seeks for thumbnails so the operator's playhead never jumps. */}
      <video {...thumbs.videoProps} src={url} muted preload="auto" hidden />
      {!isSupported && <UnsupportedNote />}
      {!highlights.hasClips ? (
        <p className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center text-sm text-fg-muted">
          No highlights yet — sync a game above and clips will appear here, or
          scrub to a moment and add one at the playhead.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OptionToggle
              label="Whose points"
              value={highlights.side}
              onChange={highlights.setSide}
              options={[
                { value: 'all', label: 'All points' },
                { value: 'A', label: teamNames.a || 'Team A' },
                { value: 'B', label: teamNames.b || 'Team B' },
              ]}
            />
            <div className="flex items-center gap-2">
              <span className="text-xs text-fg-muted">
                {selected.length} of {cards.length} selected
              </span>
              <Button variant="ghost" size="sm" onClick={highlights.toggleAll}>
                {highlights.allSelected ? 'Clear' : 'Select all'}
              </Button>
            </div>
          </div>
          {cards.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-surface p-6 text-center text-sm text-fg-muted">
              No clips for this side in the synced games.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <HighlightCard
                  key={card.id}
                  card={card}
                  thumbnail={thumbs.thumbnailOf(card)}
                  isSelected={isSelected(card.id)}
                  ratio={job?.target === card.id ? job.ratio : null}
                  isBusy={!isSupported || job !== null}
                  onPreview={() => onPreview(card)}
                  onToggle={() => highlights.toggle(card.id)}
                  onDownload={() => void exporter.renderClip(card, withScore)}
                  onRemove={
                    card.kind === 'manual'
                      ? () => highlights.remove(card.id)
                      : undefined
                  }
                />
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
            <OptionToggle
              label="Score overlay"
              value={withScore ? 'score' : 'clean'}
              onChange={(v) => setWithScore(v === 'score')}
              options={[
                { value: 'score', label: 'With score' },
                { value: 'clean', label: 'Clean footage' },
              ]}
            />
            <span className="text-[13px] text-fg-subtle">
              {formatClockMs(totalMs)} total · each clip downloads as its own
              MP4
            </span>
            <Button
              disabled={!isSupported || selected.length === 0 || job !== null}
              onClick={() => void exporter.renderClips(selected, withScore)}
            >
              <Download />
              Download {selected.length} clip{plural}
            </Button>
          </div>
          <p className="text-[11px] text-fg-subtle">
            Clips export at the source aspect ratio — crop to 9:16 in your
            editor for Reels.
          </p>
        </>
      )}
    </section>
  );
}
