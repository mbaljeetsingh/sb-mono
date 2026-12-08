import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/react/file-input';
import { Camera, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

// The bucket's types. Size is checked after compression, so only absurd
// originals are turned away here.
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );
  return url;
}

/** Click or drop a photo on the avatar; it uploads when the form saves. */
export function ProfilePhotoField({
  file,
  onFileChange,
  currentUrl,
  name,
  disabled,
}: {
  file: File | null;
  onFileChange: (file: File | null) => void;
  currentUrl: string | null;
  name: string;
  disabled?: boolean;
}) {
  const preview = useObjectUrl(file);
  const src = preview ?? currentUrl;
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <FileInput
      accept={ACCEPT}
      maxSize={MAX_ORIGINAL_BYTES}
      value={file ? [file] : []}
      onValueChange={(files) => onFileChange(files[0] ?? null)}
      onReject={() => toast.error('Choose a JPEG, PNG, WebP or GIF image.')}
      disabled={disabled}
    >
      <FileInputDropzone className="group/photo flex shrink-0 flex-col items-center gap-1.5">
        <div className="relative">
          <FileInputTrigger
            aria-label="Choose a profile photo"
            className="group relative rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/30 group-data-dragging/photo:ring-2 group-data-dragging/photo:ring-primary disabled:opacity-60"
          >
            <Avatar className="size-20 lg:size-28">
              {src && <AvatarImage key={src} src={src} alt="Profile photo" />}
              <AvatarFallback className="bg-secondary text-3xl font-semibold text-foreground">
                {initial}
              </AvatarFallback>
            </Avatar>
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Camera className="size-6 text-white" />
            </span>
          </FileInputTrigger>
          {file && !disabled && (
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              aria-label="Keep the current photo"
              className="absolute -top-1 -right-1 rounded-full shadow"
              onClick={() => onFileChange(null)}
            >
              <X />
            </Button>
          )}
        </div>
        <p className="max-w-28 truncate text-xs text-fg-muted lg:max-w-full">
          {file ? 'New photo' : 'Change photo'}
        </p>
      </FileInputDropzone>
    </FileInput>
  );
}
