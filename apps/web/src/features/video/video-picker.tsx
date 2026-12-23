import { type ComponentProps, type RefObject, useRef } from 'react';
import { Button } from '@/components/ui/button';

type OnFiles = (files: File[]) => void;

export function VideoInput({
  ref,
  onFiles,
}: {
  ref: RefObject<HTMLInputElement | null>;
  onFiles: OnFiles;
}) {
  return (
    <input
      ref={ref}
      type="file"
      accept="video/*"
      multiple
      hidden
      onChange={(e) => {
        const files = Array.from(e.currentTarget.files ?? []);
        // Re-picking the same file must still fire a change.
        e.currentTarget.value = '';
        onFiles(files);
      }}
    />
  );
}

type VideoPickerProps = Omit<ComponentProps<typeof Button>, 'onClick'> & {
  onFiles: OnFiles;
};

export function VideoPicker({ onFiles, ...buttonProps }: VideoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <VideoInput ref={input} onFiles={onFiles} />
      <Button {...buttonProps} onClick={() => input.current?.click()} />
    </>
  );
}
