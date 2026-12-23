import { Ellipsis, FileVideo, X } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { OverlaySize } from './score-overlay';
import { VideoInput } from './video-picker';

const SIZES: readonly { value: OverlaySize; label: string }[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
];

type VideoMenuProps = {
  /** There's a score on the video, so it has a size. */
  hasScore: boolean;
  scoreSize: OverlaySize;
  onScoreSize: (size: OverlaySize) => void;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
};

/** What's seldom needed once a video is in: the size of its score, another
 *  file, or none. */
export function VideoMenu({
  hasScore,
  scoreSize,
  onScoreSize,
  onFiles,
  onRemove,
}: VideoMenuProps) {
  // Outside the menu, which is gone by the time a file is picked.
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <VideoInput ref={input} onFiles={onFiles} />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Video options"
              title="Video options"
              className="size-11"
            />
          }
        >
          <Ellipsis className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {hasScore && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel>Score size</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={scoreSize}
                  onValueChange={(next) => {
                    const picked = SIZES.find((size) => size.value === next);
                    if (picked) onScoreSize(picked.value);
                  }}
                >
                  {SIZES.map(({ value, label }) => (
                    <DropdownMenuRadioItem
                      key={value}
                      value={value}
                      className="min-h-10"
                      closeOnSelect
                    >
                      {label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="min-h-10"
              onClick={() => input.current?.click()}
            >
              <FileVideo />
              Change video
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" onClick={onRemove}>
              <X />
              Remove video
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
