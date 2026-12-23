import { Loader2, VideoIcon } from 'lucide-react';
import { useFileDrop } from '@/hooks/use-file-drop';
import { isIPhoneOrIPad } from '@/lib/is-iphone-or-ipad';
import { cn } from '@/lib/utils';
import { VideoPicker } from './video-picker';

type AddVideoProps = {
  isOpening: boolean;
  /** Back from a video that was removed, whose menu had the focus. */
  autoFocus: boolean;
  onFiles: (files: File[]) => void;
};

/** Where a match's video goes in: picked, or dropped anywhere on the page. */
export function AddVideo({ isOpening, autoFocus, onFiles }: AddVideoProps) {
  const isOver = useFileDrop((files) => {
    if (!isOpening) onFiles(files);
  });
  const isDropping = isOver && !isOpening;
  return (
    <section className="flex flex-col gap-2">
      <VideoPicker
        variant={isDropping ? 'default' : 'outline'}
        className="h-auto w-full flex-col gap-1 rounded-2xl border-dashed border-border-strong py-5 whitespace-normal"
        autoFocus={autoFocus}
        disabled={isOpening}
        onFiles={onFiles}
      >
        {isOpening ? (
          <Loader2 className="size-6 animate-spin" />
        ) : (
          <VideoIcon className="size-6" />
        )}
        <span className="text-base font-semibold">
          {isDropping ? 'Drop it to add it' : 'Add video'}
        </span>
        <span
          className={cn('font-normal', !isDropping && 'text-muted-foreground')}
        >
          Watch it with the score and jump to any point. It stays on this
          device.
          <span className="hidden pointer-fine:block">
            Click to choose it, or drop it anywhere on this page.
          </span>
        </span>
      </VideoPicker>
      {isIPhoneOrIPad() && (
        <p className="px-1 text-sm text-muted-foreground">
          Long video? In the photo picker, open ••• &gt; Options and set Format
          to Current. Otherwise your phone converts it first, which can take
          minutes.
        </p>
      )}
    </section>
  );
}
