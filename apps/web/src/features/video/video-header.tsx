import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { VideoExport } from './use-video-export';

type VideoHeaderProps = {
  fileName: string;
  exporter: VideoExport;
  /** What can be done with the video. */
  children: ReactNode;
};

/** The video's name, or how saving it is going: in the same place, so that
 *  nothing below moves. */
export function VideoHeader({
  fileName,
  exporter,
  children,
}: VideoHeaderProps) {
  const { isSupported, job, cancel } = exporter;
  const percent = job && Math.floor(job.ratio * 100);
  return (
    <>
      <div className="relative flex h-12 items-center gap-2">
        <div role="status" className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">
            {job ? `Saving ${job.what}` : 'Video'}
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {job ? 'Keep this page open.' : fileName}
            {!job && (
              <span className="max-sm:hidden">. It stays on this device.</span>
            )}
          </p>
        </div>
        {job ? (
          <>
            <span className="text-sm tabular-nums">{percent}%</span>
            <Button
              variant="secondary"
              className="h-10 px-4"
              disabled={job.isStopping}
              onClick={cancel}
            >
              {job.isStopping ? 'Stopping…' : 'Cancel'}
            </Button>
            <Progress
              aria-label={`Saving ${job.what}`}
              value={percent}
              className="absolute inset-x-0 -bottom-2 **:data-[slot=progress-track]:h-1"
            />
          </>
        ) : (
          children
        )}
      </div>
      {!isSupported && (
        <p className="text-sm text-muted-foreground">
          This browser can’t make videos. Use a recent Chrome, Edge or Safari to
          save this one or its clips.
        </p>
      )}
    </>
  );
}
