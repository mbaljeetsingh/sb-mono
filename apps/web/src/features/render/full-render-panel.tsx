import { Download, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExportProgress, UnsupportedNote } from './export-progress';
import type { useRenderExport } from './use-render-export';

type FullRenderPanelProps = {
  exporter: ReturnType<typeof useRenderExport>;
  frameCount: number;
  syncedCount: number;
  totalGames: number;
};

/** The whole recording with the score burned in. */
export function FullRenderPanel({
  exporter,
  frameCount,
  syncedCount,
  totalGames,
}: FullRenderPanelProps) {
  const { isSupported, job, outputUrl } = exporter;
  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      {!isSupported && <UnsupportedNote />}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={!isSupported || frameCount === 0 || job !== null}
          onClick={() => void exporter.renderFull()}
        >
          <Film />
          Render video
        </Button>
        <span className="text-xs text-fg-muted">
          {frameCount} score change{frameCount === 1 ? '' : 's'} will be drawn
          {totalGames > 1 && ` from ${syncedCount} of ${totalGames} games`}.
        </span>
        {outputUrl && (
          <Button
            variant="secondary"
            className="ml-auto"
            onClick={exporter.downloadOutput}
          >
            <Download />
            Download MP4
          </Button>
        )}
      </div>
      {job?.target === 'full' && <ExportProgress ratio={job.ratio} />}
      {outputUrl && (
        // biome-ignore lint/a11y/useMediaCaption: the user's own footage
        <video
          src={outputUrl}
          controls
          className="w-full rounded-md border border-border bg-black"
        />
      )}
      <p className="text-[11px] text-fg-subtle">
        Beta · encoded in your browser, nothing is uploaded. Long matches take
        real time to encode.
      </p>
    </section>
  );
}
