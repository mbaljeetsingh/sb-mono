import { Download, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExportProgress, UnsupportedNote } from './export-progress';
import { RenderCard } from './render-card';
import type { RenderExport } from './use-render-export';

type FullRenderPanelProps = {
  exporter: RenderExport;
  frameCount: number;
  syncedCount: number;
  totalGames: number;
};

export function FullRenderPanel({
  exporter,
  frameCount,
  syncedCount,
  totalGames,
}: FullRenderPanelProps) {
  const { isSupported, job, outputUrl } = exporter;
  return (
    <RenderCard title="Export">
      <div className="space-y-3">
        {!isSupported && <UnsupportedNote />}
        <p className="text-sm text-fg-muted">
          {frameCount} score change{frameCount === 1 ? '' : 's'} will be drawn
          {totalGames > 1 && ` from ${syncedCount} of ${totalGames} games`}.
        </p>
        <Button
          size="lg"
          className="h-12 w-full text-[15px] font-semibold"
          disabled={!isSupported || frameCount === 0 || job !== null}
          onClick={() => void exporter.renderFull()}
        >
          <Film />
          Render video
        </Button>
        {job?.target === 'full' && <ExportProgress ratio={job.ratio} />}
        {outputUrl && (
          <>
            {/* biome-ignore lint/a11y/useMediaCaption: the user's own footage */}
            <video
              src={outputUrl}
              controls
              className="w-full rounded-2xl bg-black"
            />
            <Button
              variant="secondary"
              className="h-11 w-full"
              onClick={exporter.downloadOutput}
            >
              <Download />
              Download MP4
            </Button>
          </>
        )}
        <p className="text-xs leading-relaxed text-fg-subtle">
          Encoded in your browser, nothing is uploaded. Long matches take real
          time to encode.
        </p>
      </div>
    </RenderCard>
  );
}
