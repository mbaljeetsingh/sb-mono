import { Download, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatClockMs } from '@/lib/played-points';
import { cn } from '@/lib/utils';
import type { Clip } from './clips';
import { PanelList } from './points-panel';

type ClipsListProps = {
  clips: readonly Clip[];
  /** The one being saved. */
  savingId: string | null;
  /** While a video is being made. */
  isLocked: boolean;
  canSave: boolean;
  onWatch: (videoMs: number) => void;
  onSave: (clip: Clip) => void;
  onRemove: (id: string) => void;
};

/** The points worth keeping, picked by the score, and any added by hand. A
 *  tap plays one; each is saved as a video of its own. */
export function ClipsList({
  clips,
  savingId,
  isLocked,
  canSave,
  onWatch,
  onSave,
  onRemove,
}: ClipsListProps) {
  if (clips.length === 0) {
    return (
      <p className="px-4 pt-1 pb-4 text-sm text-muted-foreground">
        Match points, close finishes and long rallies in this video show here.
        Clip this, under the video, adds the moment you’re watching.
      </p>
    );
  }
  return (
    <PanelList>
      <ul>
        {clips.map((clip) => (
          <li key={clip.id} className="flex items-center">
            <Button
              variant="ghost"
              aria-label={`Watch ${clip.title}, ${clip.meta}`}
              className="h-14 min-w-0 flex-1 justify-start gap-2.5 rounded-xl px-2"
              onClick={() => onWatch(clip.startMs)}
            >
              <span
                className={cn(
                  'size-2.5 shrink-0 rounded-full',
                  clip.side === 'A' && 'bg-team-a-fill',
                  clip.side === 'B' && 'bg-team-b-fill',
                  clip.side === null && 'bg-muted-foreground'
                )}
              />
              <span className="flex min-w-0 flex-1 flex-col text-left">
                <span className="truncate">{clip.title}</span>
                <span className="truncate text-xs font-normal text-muted-foreground tabular-nums">
                  {clip.meta}
                </span>
              </span>
              <span className="font-normal text-muted-foreground tabular-nums">
                {formatClockMs(clip.endMs - clip.startMs)}
              </span>
            </Button>
            {clip.kind === 'manual' && (
              <Button
                variant="ghost"
                size="icon-lg"
                className="size-11"
                aria-label="Remove clip"
                title="Remove clip"
                disabled={isLocked}
                onClick={() => onRemove(clip.id)}
              >
                <X />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-lg"
              className="size-11"
              aria-label={`Save ${clip.title}, ${clip.meta}`}
              title="Save clip"
              disabled={isLocked || !canSave}
              onClick={() => onSave(clip)}
            >
              {clip.id === savingId ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Download />
              )}
            </Button>
          </li>
        ))}
      </ul>
    </PanelList>
  );
}
