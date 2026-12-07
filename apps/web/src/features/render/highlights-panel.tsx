import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatClockMs } from '@/lib/highlight-clips';
import type { ClipCard } from './clip-cards';
import { UnsupportedNote } from './export-progress';
import { HighlightCard } from './highlight-card';
import { OptionToggle } from './option-toggle';
import type { Highlights } from './use-highlights';
import type { RenderExport } from './use-render-export';
import { useThumbnails } from './use-thumbnails';

type HighlightsPanelProps = {
  url: string;
  highlights: Highlights;
  exporter: RenderExport;
  teamNames: { a: string; b: string };
  onPreview: (card: ClipCard) => void;
};

// Each clip exports as its own MP4 — score burned in, or clean for editing.
export function HighlightsPanel({
  url,
  highlights,
  exporter,
  teamNames,
  onPreview,
}: HighlightsPanelProps) {
  const [withScore, setWithScore] = useState(true);
  const { cards, selected } = highlights;
  const thumbs = useThumbnails(cards);
  const totalMs = selected.reduce((sum, c) => sum + c.endMs - c.startMs, 0);
  const empty = (text: string) => (
    <p className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center text-sm text-fg-muted">
      {text}
    </p>
  );

  return (
    <section className="space-y-3">
      {/* Thumbnails seek this copy so the operator's playhead never jumps. */}
      <video {...thumbs.videoProps} src={url} muted preload="auto" hidden />
      {!exporter.isSupported && <UnsupportedNote />}
      {!highlights.hasClips ? (
        empty(
          'No highlights yet — sync a game above and clips will appear here, or scrub to a moment and add one at the playhead.'
        )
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
            <div className="flex items-center gap-2 text-xs text-fg-muted">
              {selected.length} of {cards.length} selected
              <Button variant="ghost" size="sm" onClick={highlights.toggleAll}>
                {highlights.allSelected ? 'Clear' : 'Select all'}
              </Button>
            </div>
          </div>
          {cards.length === 0 ? (
            empty('No clips for this side in the synced games.')
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <HighlightCard
                  key={card.id}
                  card={card}
                  thumbnail={thumbs.thumbnailOf(card)}
                  highlights={highlights}
                  exporter={exporter}
                  withScore={withScore}
                  onPreview={() => onPreview(card)}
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
              {formatClockMs(totalMs)} total · each clip is its own MP4
            </span>
            <Button
              disabled={
                !exporter.isSupported ||
                !selected.length ||
                exporter.job !== null
              }
              onClick={() => void exporter.renderClips(selected, withScore)}
            >
              <Download />
              Download {selected.length} clip{selected.length === 1 ? '' : 's'}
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
