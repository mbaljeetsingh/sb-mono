import { Download, FileVideo, Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { describeShown, isFileItself, type Shown } from './as-shown';
import type { Clip } from './clips';
import type { PlayerLayer } from './player-controls';
import type { VideoExport } from './use-video-export';

type SaveMenuProps = {
  exporter: VideoExport;
  clips: readonly Clip[];
  shown: Shown;
  /** Its switch in the player; null where it can't be done. */
  tracking: PlayerLayer | null;
};

/** Saves the match as one video, or all of its highlights as clips, the way
 *  the player shows them. */
export function SaveMenu({ exporter, clips, shown, tracking }: SaveMenuProps) {
  const count = clips.length;
  const isUnchanged = isFileItself(shown);
  // Saved now, the later points would be without.
  const tracked = tracking?.progress;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            className="h-10 px-4"
            disabled={!exporter.isSupported}
          />
        }
      >
        <Download data-icon="inline-start" />
        Save
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {tracked
              ? `Tracking isn’t done yet (${tracked}). Wait for it, or switch it off to save now.`
              : `Saved as shown: ${describeShown(shown, tracking !== null)}`}
          </DropdownMenuLabel>
          <DropdownMenuItem
            className="min-h-11"
            disabled={Boolean(tracked) || isUnchanged}
            onClick={() => void exporter.saveMatch(shown)}
          >
            <FileVideo />
            Whole match
            {isUnchanged && (
              <span className="ml-auto text-xs">Same as your file</span>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11"
            disabled={Boolean(tracked) || count === 0}
            onClick={() => void exporter.saveClips(clips, shown)}
          >
            <Scissors />
            All highlights ({count} clip{count === 1 ? '' : 's'})
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
