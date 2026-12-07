import { type ComponentProps, useRef } from 'react';
import { Button } from '@/components/ui/button';

type VideoPickerProps = Omit<ComponentProps<typeof Button>, 'onClick'> & {
  onFiles: (files: File[]) => void;
};

export function VideoPicker({ onFiles, ...buttonProps }: VideoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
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
      <Button {...buttonProps} onClick={() => input.current?.click()} />
    </>
  );
}
